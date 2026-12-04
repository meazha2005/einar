import crypto from "crypto";
import { NextResponse } from "next/server";
import { ensureDatabaseReady } from "@/lib/bootstrap";
import { queryRows } from "@/lib/db";
import { finalizePaidOrder, type OrderRecordRow } from "@/lib/orderPayment";

export async function POST(req: Request) {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
    const signature = req.headers.get("x-razorpay-signature")?.trim();
    const rawBody = await req.text();

    if (!webhookSecret || !signature) {
      return NextResponse.json({ error: "Webhook verification not configured." }, { status: 401 });
    }

    const expected = crypto
      .createHmac("sha256", webhookSecret)
      .update(rawBody)
      .digest("hex");

    const sigBuf = Buffer.from(signature, "utf8");
    const expBuf = Buffer.from(expected, "utf8");
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
    }

    const payload = JSON.parse(rawBody) as {
      event?: string;
      payload?: {
        payment?: { entity?: { id?: string; order_id?: string; amount?: number; currency?: string; status?: string } };
        order?: { entity?: { id?: string; amount_paid?: number; currency?: string } };
      };
    };

    const event = payload.event || "";
    if (event !== "payment.captured" && event !== "order.paid") {
      return NextResponse.json({ ok: true, ignored: true });
    }

    const paymentEntity = payload.payload?.payment?.entity;
    const orderEntity = payload.payload?.order?.entity;
    const gatewayOrderId = paymentEntity?.order_id || orderEntity?.id;
    const gatewayPaymentId = paymentEntity?.id;

    if (!gatewayOrderId || !gatewayPaymentId) {
      return NextResponse.json({ ok: true });
    }

    if (event === "payment.captured" && paymentEntity?.status !== "captured") {
      return NextResponse.json({ error: "Payment is not captured." }, { status: 400 });
    }

    await ensureDatabaseReady();
    const rows = await queryRows<OrderRecordRow>(
      `SELECT * FROM einar_orders WHERE razorpay_order_id = ? LIMIT 1`,
      [gatewayOrderId]
    );
    const order = rows[0];
    if (!order) {
      return NextResponse.json({ ok: true });
    }

    const paidPaise = Number(paymentEntity?.amount ?? orderEntity?.amount_paid ?? 0);
    const currency = paymentEntity?.currency || orderEntity?.currency;
    if (
      paidPaise !== Number(order.total_inr) * 100 ||
      currency !== "INR"
    ) {
      return NextResponse.json({ error: "Amount or currency mismatch." }, { status: 400 });
    }

    await finalizePaidOrder({
      orderId: Number(order.id),
      gatewayPaymentId,
      sessionId: "webhook",
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[Payment webhook error]", err);
    return NextResponse.json({ error: "Webhook processing failed." }, { status: 500 });
  }
}
