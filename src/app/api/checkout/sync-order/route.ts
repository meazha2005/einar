import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { ensureDatabaseReady } from "@/lib/bootstrap";
import { queryRows } from "@/lib/db";
import {
  reconcilePendingOrder,
  type OrderRecordRow,
} from "@/lib/orderPayment";
import { handleApiError } from "@/lib/apiHelpers";

const SyncOrderSchema = z.object({
  orderId: z.number().int().positive(),
});

export async function POST(req: Request) {
  try {
    await ensureDatabaseReady();
    const user = await requireUser();
    const body = await req.json();
    const data = SyncOrderSchema.parse(body);

    const rows = await queryRows<OrderRecordRow>(
      `SELECT * FROM einar_orders WHERE id = ? AND user_id = ? LIMIT 1`,
      [data.orderId, user.id]
    );
    const order = rows[0];
    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    const paid = await reconcilePendingOrder(order);
    return NextResponse.json({
      ok: true,
      paid,
      orderId: Number(order.id),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
