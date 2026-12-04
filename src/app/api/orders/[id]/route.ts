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

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    await ensureDatabaseReady();
    const { id } = await ctx.params;
    const orderId = Number(id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      return NextResponse.json({ error: "Invalid order ID." }, { status: 400 });
    }

    let rows = await queryRows<OrderRecordRow>(
      `SELECT * FROM einar_orders WHERE id = ? LIMIT 1`,
      [orderId]
    );
    let o = rows[0];
    if (!o) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }
    const isOwner = o.user_id !== null && Number(o.user_id) === user.id;
    if (!isOwner && user.role !== "admin") {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    if (o.payment_status === "pending" && o.razorpay_order_id) {
      const reconciled = await reconcilePendingOrder(o);
      if (reconciled) {
        rows = await queryRows<OrderRecordRow>(
          `SELECT * FROM einar_orders WHERE id = ? LIMIT 1`,
          [orderId]
        );
        if (rows[0]) o = rows[0];
      }
    }

    const items = await queryRows<RowDataPacket>(
      `SELECT * FROM einar_order_items WHERE order_id = ?`,
      [o.id]
    );

    const totalInr = Number(o.total_inr);
    const onlinePaidInr = Number(o.online_paid_inr ?? 0);
    const cashPaidInr = Number(o.cash_paid_inr ?? 0);
    const collected = Math.min(totalInr, onlinePaidInr + cashPaidInr);
    const balanceDueInr =
      o.payment_status === "paid" ? 0 : Math.max(0, totalInr - collected);

    return NextResponse.json({
      order: {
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
        razorpayOrderId: o.razorpay_order_id,
        razorpayPaymentId: o.razorpay_payment_id,
        invoiceSentAt: o.invoice_sent_at
          ? new Date(o.invoice_sent_at).toISOString()
          : null,
        createdAt: new Date(o.created_at).toISOString(),
        items: items.map((it) => ({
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
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
