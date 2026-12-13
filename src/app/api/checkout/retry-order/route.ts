import { NextResponse } from "next/server";
import { z } from "zod";
import type { RowDataPacket } from "mysql2";
import { requireUser } from "@/lib/auth";
import { ensureDatabaseReady } from "@/lib/bootstrap";
import { executeSql, queryRows } from "@/lib/db";
import {
  createGatewayClient,
  reconcilePendingOrder,
  type OrderRecordRow,
} from "@/lib/orderPayment";
import { handleApiError } from "@/lib/apiHelpers";

const RetryOrderSchema = z.object({
  orderId: z.number().int().positive(),
});

interface OrderStockRow extends RowDataPacket {
  product_name: string;
  size_code: string;
  quantity: number;
  stock_qty: number | null;
}

export async function POST(req: Request) {
  try {
    await ensureDatabaseReady();
    const user = await requireUser();
    const body = await req.json();
    const data = RetryOrderSchema.parse(body);

    const rows = await queryRows<OrderRecordRow>(
      `SELECT * FROM einar_orders WHERE id = ? AND user_id = ? LIMIT 1`,
      [data.orderId, user.id]
    );
    const order = rows[0];
    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    // Authoritative check first: if already captured on gateway, finalize instead of double-charging
    const alreadyPaid = await reconcilePendingOrder(order);
    if (alreadyPaid || order.payment_status === "paid") {
      return NextResponse.json({
        alreadyPaid: true,
        orderId: Number(order.id),
      });
    }

    // Verify live inventory availability before reopening payment sheet
    const itemsWithStock = await queryRows<OrderStockRow>(
      `SELECT oi.product_name, oi.size_code, oi.quantity,
              COALESCE(inv_exact.stock_qty, inv_fallback.stock_qty) AS stock_qty
       FROM einar_order_items oi
       LEFT JOIN einar_product_inventory inv_exact
         ON inv_exact.product_id = oi.product_id
        AND inv_exact.size_code = oi.size_code
        AND inv_exact.colour_name = oi.colour_name
       LEFT JOIN einar_product_inventory inv_fallback
         ON inv_fallback.id = (
           SELECT inv2.id
           FROM einar_product_inventory inv2
           WHERE inv2.product_id = oi.product_id
             AND inv2.size_code = oi.size_code
           ORDER BY inv2.id ASC
           LIMIT 1
         )
       WHERE oi.order_id = ?`,
      [order.id]
    );

    for (const it of itemsWithStock) {
      const avail = Number(it.stock_qty ?? 0);
      if (avail < Number(it.quantity)) {
        return NextResponse.json(
          {
            error: `Only ${Math.max(0, avail)} left for ${it.product_name} (${it.size_code}). Cannot complete payment for this order.`,
          },
          { status: 400 }
        );
      }
    }

    const { keyId, client } = createGatewayClient();
    const amountPaise = Number(order.total_inr) * 100;
    let gatewayOrderId = order.razorpay_order_id;

    let needNewGatewayOrder = !gatewayOrderId;
    if (gatewayOrderId) {
      try {
        const existingGw = await client.orders.fetch(gatewayOrderId);
        if (existingGw?.status === "paid") {
          const settled = await reconcilePendingOrder(order);
          if (settled) {
            return NextResponse.json({
              alreadyPaid: true,
              orderId: Number(order.id),
            });
          }
          needNewGatewayOrder = true;
        } else if (
          !existingGw ||
          Number(existingGw.amount) !== amountPaise
        ) {
          needNewGatewayOrder = true;
        }
      } catch {
        needNewGatewayOrder = true;
      }
    }

    if (needNewGatewayOrder) {
      try {
        const created = await client.orders.create({
          amount: amountPaise,
          currency: "INR",
          receipt: order.order_number,
          notes: {
            orderNumber: order.order_number,
            customerEmail: order.customer_email,
            retryOrderId: String(order.id),
          },
        });
        gatewayOrderId = created.id;
        await executeSql(
          `UPDATE einar_orders
           SET razorpay_order_id = ?, payment_status = 'pending', order_status = 'pending'
           WHERE id = ?`,
          [gatewayOrderId, order.id]
        );
      } catch (gwErr) {
        const desc =
          (gwErr as { error?: { description?: string } })?.error?.description ||
          (gwErr instanceof Error ? gwErr.message : "Payment gateway unavailable.");
        return NextResponse.json(
          { error: `Payment gateway unavailable: ${desc}` },
          { status: 502 }
        );
      }
    }

    return NextResponse.json({
      alreadyPaid: false,
      keyId,
      orderId: Number(order.id),
      orderNumber: order.order_number,
      razorpayOrderId: gatewayOrderId,
      amountPaise,
      currency: "INR",
      prefill: {
        name: order.customer_name,
        email: order.customer_email,
        contact: order.customer_phone,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
