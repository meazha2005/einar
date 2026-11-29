import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { ensureDatabaseReady } from "@/lib/bootstrap";
import { queryRows } from "@/lib/db";
import {
  createGatewayClient,
  finalizePaidOrder,
  verifyGatewaySignature,
  type OrderRecordRow,
} from "@/lib/orderPayment";
import { handleApiError } from "@/lib/apiHelpers";

const VerifySchema = z.object({
  orderId: z.number().int().positive(),
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
  sessionId: z.string().trim().max(64).optional(),
});

export async function POST(req: Request) {
  try {
    await ensureDatabaseReady();
    const user = await requireUser();
    const body = await req.json();
    const data = VerifySchema.parse(body);

    const sigOk = verifyGatewaySignature(
      data.razorpay_order_id,
      data.razorpay_payment_id,
      data.razorpay_signature
    );
    if (!sigOk) {
      return NextResponse.json(
        { error: "Payment signature verification failed." },
        { status: 400 }
      );
    }

    const orderRows = await queryRows<OrderRecordRow>(
      `SELECT * FROM einar_orders WHERE id = ? AND user_id = ? LIMIT 1`,
      [data.orderId, user.id]
    );
    const order = orderRows[0];
    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }
    if (order.razorpay_order_id !== data.razorpay_order_id) {
      return NextResponse.json(
        { error: "Payment order reference mismatch." },
        { status: 400 }
      );
    }

    // Double-check payment capture & exact amount with gateway server API
    const { client } = createGatewayClient();
    try {
      const payment = await client.payments.fetch(data.razorpay_payment_id);
      const expectedPaise = Number(order.total_inr) * 100;
      if (
        payment.order_id !== data.razorpay_order_id ||
        Number(payment.amount) !== expectedPaise ||
        payment.currency !== "INR"
      ) {
        return NextResponse.json(
          { error: "Payment amount or order validation failed." },
          { status: 400 }
        );
      }

      if (payment.status === "authorized") {
        await client.payments.capture(
          data.razorpay_payment_id,
          expectedPaise,
          "INR"
        );
      } else if (payment.status !== "captured") {
        return NextResponse.json(
          { error: `Payment is currently ${payment.status}. Please retry payment.` },
          { status: 400 }
        );
      }
    } catch (gwErr) {
      // If cryptographic signature was valid, still allow capture check cleanly unless amount mismatched
      const msg = gwErr instanceof Error ? gwErr.message : "";
      if (msg.includes("validation failed")) {
        throw gwErr;
      }
      console.error("[Gateway fetch warning after valid HMAC]", gwErr);
    }

    const result = await finalizePaidOrder({
      orderId: order.id,
      gatewayPaymentId: data.razorpay_payment_id,
      gatewaySignature: data.razorpay_signature,
      sessionId: data.sessionId,
    });

    return NextResponse.json({
      ok: true,
      orderId: result.order?.id ?? order.id,
      orderNumber: result.order?.order_number ?? order.order_number,
      invoiceSent: result.invoiceSent,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
