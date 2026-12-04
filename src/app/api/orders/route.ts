import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import { requireUser } from "@/lib/auth";
import { ensureDatabaseReady } from "@/lib/bootstrap";
import { queryRows } from "@/lib/db";
import {
  reconcilePendingOrder,
  type OrderRecordRow,
} from "@/lib/orderPayment";
import { handleApiError, safeParseJson } from "@/lib/apiHelpers";

interface OrderItemRow extends RowDataPacket {
  id: number;
  order_id: number;
  product_id: number;
  sku_code: string;
  product_name: string;
  product_image: string;
  size_code: string;
  colour_name: string;
  unit_price_inr: number;
  quantity: number;
  line_total_inr: number;
}

export async function GET() {
  try {
    const user = await requireUser();
    await ensureDatabaseReady();

    let orders = await queryRows<OrderRecordRow>(
      `SELECT * FROM einar_orders WHERE user_id = ? ORDER BY created_at DESC`,
      [user.id]
    );

    if (orders.length === 0) {
      return NextResponse.json({ orders: [] });
    }

    // Reconcile recent pending orders against the payment gateway so paid orders never linger as pending
    const pendingToSync = orders
      .filter((o) => o.payment_status === "pending" && o.razorpay_order_id)
      .slice(0, 5);

    if (pendingToSync.length > 0) {
      const results = await Promise.all(
        pendingToSync.map((o) => reconcilePendingOrder(o))
      );
      if (results.some(Boolean)) {
        orders = await queryRows<OrderRecordRow>(
          `SELECT * FROM einar_orders WHERE user_id = ? ORDER BY created_at DESC`,
          [user.id]
        );
      }
    }

    const orderIds = orders.map((o) => o.id);
    const placeholders = orderIds.map(() => "?").join(",");
    const items = await queryRows<OrderItemRow>(
      `SELECT * FROM einar_order_items WHERE order_id IN (${placeholders})`,
      orderIds
    );

    const itemMap = new Map<number, typeof items>();
    for (const item of items) {
      const oid = Number(item.order_id);
      const list = itemMap.get(oid) ?? [];
      list.push(item);
      itemMap.set(oid, list);
    }

    const formatted = orders.map((o) => {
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
        orderStatus: o.payment_status === "pending" ? "pending" : o.order_status,
        razorpayPaymentId: o.razorpay_payment_id,
        invoiceSentAt: o.invoice_sent_at
          ? new Date(o.invoice_sent_at).toISOString()
          : null,
        createdAt: new Date(o.created_at).toISOString(),
        items: (itemMap.get(Number(o.id)) ?? []).map((it) => ({
          id: Number(it.id),
          productId: Number(it.product_id),
          skuCode: it.sku_code,
          productName: it.product_name,
          productImage: it.product_image,
          sizeCode: it.size_code,
          colourName: it.colour_name,
          unitPriceInr: Number(it.unit_price_inr),
          quantity: Number(it.quantity),
          lineTotalInr: Number(it.line_total_inr),
        })),
      };
    });

    return NextResponse.json({ orders: formatted });
  } catch (err) {
    return handleApiError(err);
  }
}
