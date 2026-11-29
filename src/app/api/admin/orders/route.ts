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

const UpdateOrderSchema = z.object({
  orderId: z.number().int().positive(),
  orderStatus: z.enum([
    "placed",
    "confirmed",
    "packed",
    "shipped",
    "delivered",
    "cancelled",
  ]),
  paymentStatus: z.enum(["pending", "paid", "failed", "refunded"]).optional(),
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
    const status = url.searchParams.get("status") || "all";
    const search = (url.searchParams.get("search") || "").trim();

    // Admin console only lists orders with successful payment
    const where: string[] = ["payment_status = 'paid'"];
    const params: unknown[] = [];

    if (status !== "all") {
      where.push("order_status = ?");
      params.push(status);
    }
    if (search) {
      const like = `%${search}%`;
      where.push(
        "(order_number LIKE ? OR invoice_number LIKE ? OR customer_name LIKE ? OR customer_email LIKE ?)"
      );
      params.push(like, like, like, like);
    }

    const whereSql = `WHERE ${where.join(" AND ")}`;
    const orders = await queryRows<RowDataPacket>(
      `SELECT * FROM einar_orders ${whereSql} ORDER BY created_at DESC LIMIT 200`,
      params
    );

    if (orders.length === 0) return NextResponse.json({ orders: [] });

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
      orders: orders.map((o) => ({
        id: Number(o.id),
        orderNumber: o.order_number,
        invoiceNumber: o.invoice_number,
        userId: Number(o.user_id),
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
        totalInr: Number(o.total_inr),
        paymentStatus: o.payment_status,
        orderStatus: o.order_status,
        razorpayOrderId: o.razorpay_order_id,
        razorpayPaymentId: o.razorpay_payment_id,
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
      })),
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

      if (STOCK_CONFIRM_STATUSES.has(data.orderStatus)) {
        await deductOrderInventoryInTx(conn, order, itemRows);
      } else if (data.orderStatus === "cancelled") {
        await restoreOrderInventoryInTx(conn, order, itemRows);
      }

      if (data.paymentStatus) {
        await conn.execute(
          `UPDATE einar_orders SET order_status = ?, payment_status = ? WHERE id = ?`,
          [data.orderStatus, data.paymentStatus, data.orderId]
        );
      } else {
        await conn.execute(
          `UPDATE einar_orders SET order_status = ? WHERE id = ?`,
          [data.orderStatus, data.orderId]
        );
      }

      await conn.commit();
      return NextResponse.json({ ok: true });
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
