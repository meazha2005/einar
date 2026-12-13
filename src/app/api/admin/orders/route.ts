import { NextResponse } from "next/server";
import { z } from "zod";
import type { RowDataPacket } from "mysql2";
import { requireAdmin } from "@/lib/auth";
import { ensureDatabaseReady } from "@/lib/bootstrap";
import { getPool } from "@/lib/db";
import { queryRows } from "@/lib/db";
import {
  deductOrderInventoryInTx,
  restoreOrderInventoryInTx,
  type OrderItemRecordRow,
  type OrderRecordRow,
} from "@/lib/orderPayment";
import { handleApiError, safeParseJson } from "@/lib/apiHelpers";
import { revalidateStorefrontInventory } from "@/lib/storeRevalidation";

const UpdateOrderSchema = z.object({
  orderId: z.number().int().positive(),
  orderStatus: z
    .enum([
      "placed",
      "confirmed",
      "packed",
      "shipped",
      "delivered",
      "cancelled",
    ])
    .optional(),
  paymentStatus: z
    .enum(["pending", "partial", "paid", "failed", "refunded"])
    .optional(),
  addOnlineInr: z.number().int().min(0).max(10000000).optional(),
  addCashInr: z.number().int().min(0).max(10000000).optional(),
  paymentReference: z.string().trim().max(80).optional(),
});

const STOCK_CONFIRM_STATUSES = new Set([
  "confirmed",
  "packed",
  "shipped",
  "delivered",
]);

export async function GET(req: Request) {
  try {
    await requireAdmin();
    await ensureDatabaseReady();
    const url = new URL(req.url);
    const source = url.searchParams.get("source") || "all";
    const status = url.searchParams.get("status") || "all";
    const search = (url.searchParams.get("search") || "").trim();

    // Admin console lists paid orders and partially paid direct-billing orders
    const baseWhere: string[] = ["payment_status IN ('paid', 'partial')"];
    const baseParams: unknown[] = [];

    if (status !== "all") {
      baseWhere.push("order_status = ?");
      baseParams.push(status);
    }
    if (search) {
      const like = `%${search}%`;
      baseWhere.push(
        "(order_number LIKE ? OR invoice_number LIKE ? OR customer_name LIKE ? OR customer_email LIKE ? OR customer_phone LIKE ?)"
      );
      baseParams.push(like, like, like, like, like);
    }

    const baseWhereSql = `WHERE ${baseWhere.join(" AND ")}`;
    const [summaryRow] = await queryRows<RowDataPacket>(
      `SELECT
         COUNT(*) AS all_count,
         COUNT(CASE WHEN order_source = 'online' THEN 1 END) AS online_count,
         COUNT(CASE WHEN order_source = 'direct' THEN 1 END) AS direct_count
       FROM einar_orders ${baseWhereSql}`,
      baseParams
    );

    const where = [...baseWhere];
    const params = [...baseParams];
    if (source === "online" || source === "direct") {
      where.push("order_source = ?");
      params.push(source);
    }

    const whereSql = `WHERE ${where.join(" AND ")}`;
    const orders = await queryRows<RowDataPacket>(
      `SELECT * FROM einar_orders ${whereSql} ORDER BY created_at DESC LIMIT 200`,
      params
    );

    const summary = {
      allCount: Number(summaryRow?.all_count ?? 0),
      onlineCount: Number(summaryRow?.online_count ?? 0),
      directCount: Number(summaryRow?.direct_count ?? 0),
    };

    if (orders.length === 0) return NextResponse.json({ orders: [], summary });

    const ids = orders.map((o) => o.id);
    const placeholders = ids.map(() => "?").join(",");
    const items = await queryRows<RowDataPacket>(
      `SELECT * FROM einar_order_items WHERE order_id IN (${placeholders})`,
      ids
    );

    const itemMap = new Map<number, RowDataPacket[]>();
    for (const it of items) {
      const oid = Number(it.order_id);
      const list = itemMap.get(oid) ?? [];
      list.push(it);
      itemMap.set(oid, list);
    }

    return NextResponse.json({
      summary,
      orders: orders.map((o) => {
        const totalInr = Number(o.total_inr);
        const onlinePaidInr = Number(o.online_paid_inr ?? 0);
        const cashPaidInr = Number(o.cash_paid_inr ?? 0);
        const collected = Math.min(totalInr, onlinePaidInr + cashPaidInr);
        const balanceDueInr =
          o.payment_status === "paid" ? 0 : Math.max(0, totalInr - collected);

        return {
          id: Number(o.id),
          orderNumber: o.order_number,
          invoiceNumber: o.invoice_number,
          orderSource: (o.order_source === "direct" ? "direct" : "online") as
            | "online"
            | "direct",
          userId: o.user_id ? Number(o.user_id) : null,
          customerName: o.customer_name,
          customerEmail: o.customer_email,
          customerPhone: o.customer_phone,
          shippingAddress: safeParseJson(o.shipping_address_json, {
            recipientName: o.customer_name,
            phone: o.customer_phone,
            line1: "",
            city: "",
            state: "",
            pincode: "",
          }),
          subtotalInr: Number(o.subtotal_inr),
          shippingInr: Number(o.shipping_inr),
          gstInr: Number(o.gst_inr),
          totalInr,
          onlinePaidInr,
          cashPaidInr,
          balanceDueInr,
          paymentMethod: String(o.payment_method || "razorpay"),
          paymentStatus: o.payment_status,
          orderStatus: o.order_status,
          razorpayOrderId: o.razorpay_order_id,
          razorpayPaymentId: o.razorpay_payment_id,
          notes: o.notes ?? null,
          invoiceSentAt: o.invoice_sent_at
            ? new Date(o.invoice_sent_at).toISOString()
            : null,
          createdAt: new Date(o.created_at).toISOString(),
          items: (itemMap.get(Number(o.id)) ?? []).map((it) => ({
            id: Number(it.id),
            skuCode: it.sku_code,
            productName: it.product_name,
            sizeCode: it.size_code,
            colourName: it.colour_name,
            unitPriceInr: Number(it.unit_price_inr),
            quantity: Number(it.quantity),
            lineTotalInr: Number(it.line_total_inr),
          })),
        };
      }),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    await ensureDatabaseReady();
    await requireAdmin();
    const body = await req.json();
    const data = UpdateOrderSchema.parse(body);

    const pool = getPool();
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [orderRows] = await conn.query<OrderRecordRow[]>(
        `SELECT * FROM einar_orders WHERE id = ? LIMIT 1 FOR UPDATE`,
        [data.orderId]
      );
      const order = orderRows[0];
      if (!order) {
        await conn.rollback();
        return NextResponse.json({ error: "Order not found." }, { status: 404 });
      }

      const [itemRows] = await conn.query<OrderItemRecordRow[]>(
        `SELECT * FROM einar_order_items WHERE order_id = ?`,
        [order.id]
      );

      const addOnline = data.addOnlineInr ?? 0;
      const addCash = data.addCashInr ?? 0;
      const totalInr = Number(order.total_inr);
      let nextOnline = Number(order.online_paid_inr ?? 0);
      let nextCash = Number(order.cash_paid_inr ?? 0);
      let nextPaymentMethod = String(order.payment_method || "razorpay");
      let nextPaymentStatus = data.paymentStatus ?? order.payment_status;
      let nextOrderStatus = data.orderStatus ?? order.order_status;

      if (addOnline > 0 || addCash > 0) {
        if (
          order.payment_status === "paid" &&
          nextOnline === 0 &&
          nextCash === 0
        ) {
          nextOnline = totalInr;
        }
        nextOnline += addOnline;
        nextCash += addCash;

        if (nextOnline + nextCash > totalInr) {
          await conn.rollback();
          return NextResponse.json(
            {
              error: `Total collected (${nextOnline + nextCash}) cannot exceed bill total (${totalInr}).`,
            },
            { status: 400 }
          );
        }

        nextPaymentMethod =
          nextOnline > 0 && nextCash > 0
            ? "split"
            : nextCash > 0
              ? "cash"
              : "online";
        nextPaymentStatus =
          nextOnline + nextCash >= totalInr ? "paid" : "partial";
      }

      if (
        (nextPaymentStatus === "paid" || nextPaymentStatus === "partial") &&
        nextOrderStatus === "pending"
      ) {
        nextOrderStatus = "confirmed";
      }

      let inventoryChanged = false;
      if (nextOrderStatus === "cancelled") {
        inventoryChanged = await restoreOrderInventoryInTx(conn, order, itemRows);
      } else if (
        (nextPaymentStatus === "paid" || nextPaymentStatus === "partial") &&
        STOCK_CONFIRM_STATUSES.has(nextOrderStatus)
      ) {
        inventoryChanged = await deductOrderInventoryInTx(conn, order, itemRows);
      }

      await conn.execute(
        `UPDATE einar_orders
         SET order_status = ?,
             payment_status = ?,
             payment_method = ?,
             online_paid_inr = ?,
             cash_paid_inr = ?,
             razorpay_payment_id = COALESCE(?, razorpay_payment_id)
         WHERE id = ?`,
        [
          nextOrderStatus,
          nextPaymentStatus,
          nextPaymentMethod,
          nextOnline,
          nextCash,
          data.paymentReference?.trim() || null,
          data.orderId,
        ]
      );

      await conn.commit();
      if (inventoryChanged) {
        revalidateStorefrontInventory();
      }
      return NextResponse.json({
        ok: true,
        orderStatus: nextOrderStatus,
        paymentStatus: nextPaymentStatus,
        paymentMethod: nextPaymentMethod,
        onlinePaidInr: nextOnline,
        cashPaidInr: nextCash,
        balanceDueInr:
          nextPaymentStatus === "paid"
            ? 0
            : Math.max(0, totalInr - (nextOnline + nextCash)),
      });
    } catch (innerErr) {
      await conn.rollback();
      throw innerErr;
    } finally {
      conn.release();
    }
  } catch (err) {
    return handleApiError(err);
  }
}
