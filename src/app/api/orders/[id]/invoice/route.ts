import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import { requireUser } from "@/lib/auth";
import { ensureDatabaseReady } from "@/lib/bootstrap";
import { executeSql, queryRows } from "@/lib/db";
import { sendOrderInvoiceEmail } from "@/lib/invoice";
import { enforceRateLimit } from "@/lib/rateLimit";
import { handleApiError, safeParseJson } from "@/lib/apiHelpers";

export async function POST(
  _req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    await ensureDatabaseReady();
    const user = await requireUser();
    const { id } = await ctx.params;
    const orderId = Number(id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      return NextResponse.json({ error: "Invalid order ID." }, { status: 400 });
    }

    const rows = await queryRows<RowDataPacket>(
      `SELECT * FROM einar_orders WHERE id = ? LIMIT 1`,
      [orderId]
    );
    const o = rows[0];
    if (!o) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }
    const isOwner = o.user_id !== null && Number(o.user_id) === user.id;
    if (!isOwner && user.role !== "admin") {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }
    const emailLimit = enforceRateLimit({
      key: `invoice-mail:${user.id}:${orderId}`,
      maxRequests: 3,
      windowMs: 10 * 60 * 1000,
      message: "Invoice email was sent recently. Please check your inbox or wait a few minutes.",
    });
    if (emailLimit) return emailLimit;
    if (o.payment_status !== "paid" && o.payment_status !== "partial") {
      return NextResponse.json(
        { error: "Invoice can only be emailed after payment confirmation." },
        { status: 400 }
      );
    }
    if (!o.customer_email || !String(o.customer_email).trim()) {
      return NextResponse.json(
        { error: "No email address is recorded for this order." },
        { status: 400 }
      );
    }

    const items = await queryRows<RowDataPacket>(
      `SELECT * FROM einar_order_items WHERE order_id = ?`,
      [o.id]
    );

    const addr = safeParseJson(o.shipping_address_json, {
      recipientName: o.customer_name,
      phone: o.customer_phone,
      line1: "",
      city: "",
      state: "",
      pincode: "",
    });

    const res = await sendOrderInvoiceEmail({
      orderNumber: o.order_number,
      invoiceNumber: o.invoice_number,
      orderSource: o.order_source === "direct" ? "direct" : "online",
      createdAt: new Date(o.created_at).toISOString(),
      customerName: o.customer_name,
      customerEmail: o.customer_email,
      customerPhone: o.customer_phone,
      address: addr,
      subtotalInr: Number(o.subtotal_inr),
      shippingInr: Number(o.shipping_inr),
      gstInr: Number(o.gst_inr),
      totalInr: Number(o.total_inr),
      paymentMethod: o.payment_method ? String(o.payment_method) : "razorpay",
      onlinePaidInr: Number(o.online_paid_inr ?? 0),
      cashPaidInr: Number(o.cash_paid_inr ?? 0),
      paymentStatus: o.payment_status,
      orderStatus: o.order_status,
      razorpayPaymentId: o.razorpay_payment_id,
      items: items.map((it) => ({
        skuCode: it.sku_code,
        productName: it.product_name,
        sizeCode: it.size_code,
        colourName: it.colour_name,
        unitPriceInr: Number(it.unit_price_inr),
        quantity: Number(it.quantity),
        lineTotalInr: Number(it.line_total_inr),
      })),
    });

    if (!res.sent) {
      return NextResponse.json(
        { error: res.error || "Could not send invoice email." },
        { status: 500 }
      );
    }

    await executeSql(
      `UPDATE einar_orders SET invoice_sent_at = NOW() WHERE id = ?`,
      [o.id]
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
