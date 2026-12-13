import crypto from "crypto";
import Razorpay from "razorpay";
import type {
  PoolConnection,
  ResultSetHeader,
  RowDataPacket,
} from "mysql2/promise";
import { getPool } from "./db";
import { getRazorpayConfig } from "./env";
import { sendOrderInvoiceEmail } from "./invoice";
import { safeParseJson } from "./apiHelpers";
import { revalidateStorefrontInventory } from "./storeRevalidation";

export interface OrderRecordRow extends RowDataPacket {
  id: number;
  order_number: string;
  invoice_number: string;
  order_source?: "online" | "direct";
  user_id: number | null;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  shipping_address_json: unknown;
  subtotal_inr: number;
  shipping_inr: number;
  gst_inr: number;
  total_inr: number;
  online_paid_inr?: number;
  cash_paid_inr?: number;
  payment_method?: "razorpay" | "online" | "cash" | "split";
  payment_status: "pending" | "partial" | "paid" | "failed" | "refunded";
  order_status:
    | "pending"
    | "placed"
    | "confirmed"
    | "packed"
    | "shipped"
    | "delivered"
    | "cancelled";
  inventory_deducted?: number;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  razorpay_signature: string | null;
  invoice_sent_at: Date | null;
  notes?: string | null;
  created_at: Date;
}

export interface OrderItemRecordRow extends RowDataPacket {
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

export function createGatewayClient() {
  const cfg = getRazorpayConfig();
  return {
    keyId: cfg.keyId,
    keySecret: cfg.keySecret,
    client: new Razorpay({
      key_id: cfg.keyId,
      key_secret: cfg.keySecret,
    }),
  };
}

export function verifyGatewaySignature(
  gatewayOrderId: string,
  gatewayPaymentId: string,
  signature: string
): boolean {
  const { keySecret } = getRazorpayConfig();
  const expected = crypto
    .createHmac("sha256", keySecret)
    .update(`${gatewayOrderId}|${gatewayPaymentId}`)
    .digest("hex");

  const sigBuf = Buffer.from(signature, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

async function applyOrderInventoryChangeInTx(
  conn: PoolConnection,
  order: OrderRecordRow,
  items: OrderItemRecordRow[],
  action: "deduct" | "restore"
): Promise<boolean> {
  const alreadyDeducted = Number(order.inventory_deducted ?? 0) === 1;
  if (action === "deduct" && alreadyDeducted) return false;
  if (action === "restore" && !alreadyDeducted) return false;

  const aggregated = new Map<
    string,
    { productId: number; sizeCode: string; colourName: string; qty: number }
  >();
  for (const item of items) {
    const qty = Math.max(0, Math.round(Number(item.quantity) || 0));
    if (qty <= 0) continue;
    const productId = Number(item.product_id);
    const sizeCode = String(item.size_code || "").trim();
    const colourName = String(item.colour_name || "").trim();
    const key = `${productId}:${sizeCode}:${colourName}`;
    const existing = aggregated.get(key);
    if (existing) {
      existing.qty += qty;
    } else {
      aggregated.set(key, { productId, sizeCode, colourName, qty });
    }
  }

  // Deterministic row lock ordering prevents deadlocks across concurrent checkouts
  const sortedItems = Array.from(aggregated.values()).sort(
    (a, b) =>
      a.productId - b.productId ||
      a.sizeCode.localeCompare(b.sizeCode) ||
      a.colourName.localeCompare(b.colourName)
  );

  const setClause =
    action === "deduct"
      ? "stock_qty = GREATEST(0, stock_qty - ?)"
      : "stock_qty = stock_qty + ?";

  for (const item of sortedItems) {
    const [exactRes] = await conn.execute<ResultSetHeader>(
      `UPDATE einar_product_inventory
       SET ${setClause}
       WHERE product_id = ? AND size_code = ? AND colour_name = ?`,
      [item.qty, item.productId, item.sizeCode, item.colourName]
    );

    if (exactRes.affectedRows === 0) {
      await conn.execute(
        `UPDATE einar_product_inventory
         SET ${setClause}
         WHERE product_id = ? AND size_code = ?
         ORDER BY id ASC
         LIMIT 1`,
        [item.qty, item.productId, item.sizeCode]
      );
    }
  }

  await conn.execute(
    `UPDATE einar_orders SET inventory_deducted = ? WHERE id = ?`,
    [action === "deduct" ? 1 : 0, order.id]
  );

  return true;
}

/**
 * Atomically deducts order item quantities from einar_product_inventory
 * at most once per order (guarded by einar_orders.inventory_deducted).
 * Must run inside an open transaction after FOR UPDATE lock on the order row.
 */
export async function deductOrderInventoryInTx(
  conn: PoolConnection,
  order: OrderRecordRow,
  items: OrderItemRecordRow[]
): Promise<boolean> {
  return applyOrderInventoryChangeInTx(conn, order, items, "deduct");
}

/**
 * Restores inventory if an already-deducted order is cancelled.
 */
export async function restoreOrderInventoryInTx(
  conn: PoolConnection,
  order: OrderRecordRow,
  items: OrderItemRecordRow[]
): Promise<boolean> {
  return applyOrderInventoryChangeInTx(conn, order, items, "restore");
}

/**
 * Idempotently marks a verified payment as paid & confirmed, deducts stock,
 * clears customer bag, records analytics purchase event, and sends invoice once.
 */
export async function finalizePaidOrder(opts: {
  orderId: number;
  gatewayPaymentId: string;
  gatewaySignature?: string | null;
  sessionId?: string;
}): Promise<{
  found: boolean;
  order?: OrderRecordRow;
  invoiceSent: boolean;
}> {
  const pool = getPool();
  const conn = await pool.getConnection();
  let committedOrder: OrderRecordRow | null = null;
  let committedItems: OrderItemRecordRow[] = [];
  let shouldSendInvoice = false;

  try {
    await conn.beginTransaction();

    const [orderRows] = await conn.query<OrderRecordRow[]>(
      `SELECT * FROM einar_orders WHERE id = ? LIMIT 1 FOR UPDATE`,
      [opts.orderId]
    );
    const order = orderRows[0];
    if (!order) {
      await conn.rollback();
      return { found: false, invoiceSent: false };
    }

    const [itemRows] = await conn.query<OrderItemRecordRow[]>(
      `SELECT * FROM einar_order_items WHERE order_id = ?`,
      [order.id]
    );

    const wasPaid = order.payment_status === "paid";
    const wasCancelled = order.order_status === "cancelled";

    const inventoryDeductedNow = !wasCancelled
      ? await deductOrderInventoryInTx(conn, order, itemRows)
      : false;

    if (!wasPaid) {
      await conn.execute(
        `UPDATE einar_orders
         SET payment_status = 'paid',
             online_paid_inr = total_inr,
             cash_paid_inr = 0,
             order_status = CASE
               WHEN order_status IN ('pending', 'placed') THEN 'confirmed'
               ELSE order_status
             END,
             razorpay_payment_id = COALESCE(?, razorpay_payment_id),
             razorpay_signature = COALESCE(?, razorpay_signature)
         WHERE id = ?`,
        [
          opts.gatewayPaymentId,
          opts.gatewaySignature ?? null,
          order.id,
        ]
      );

      if (order.user_id) {
        await conn.execute(`DELETE FROM einar_cart_items WHERE user_id = ?`, [
          order.user_id,
        ]);
      }

      await conn.execute(
        `INSERT INTO einar_analytics_events (event_type, page_path, user_id, session_id, metadata_json)
         VALUES ('purchase', '/checkout', ?, ?, ?)`,
        [
          order.user_id ?? null,
          opts.sessionId || "checkout",
          JSON.stringify({
            orderId: order.id,
            orderNumber: order.order_number,
            totalInr: Number(order.total_inr),
          }),
        ]
      );

      shouldSendInvoice = !order.invoice_sent_at;
    }

    await conn.commit();
    if (inventoryDeductedNow) {
      revalidateStorefrontInventory();
    }
    committedOrder = {
      ...order,
      payment_status: "paid",
      order_status:
        order.order_status === "pending" || order.order_status === "placed"
          ? "confirmed"
          : order.order_status,
      razorpay_payment_id: opts.gatewayPaymentId || order.razorpay_payment_id,
    };
    committedItems = itemRows;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  let invoiceSent = false;
  if (committedOrder && shouldSendInvoice && committedOrder.customer_email) {
    const addr = safeParseJson(committedOrder.shipping_address_json, {
      recipientName: committedOrder.customer_name,
      phone: committedOrder.customer_phone,
      line1: "",
      city: "",
      state: "",
      pincode: "",
    });

    const mailRes = await sendOrderInvoiceEmail({
      orderNumber: committedOrder.order_number,
      invoiceNumber: committedOrder.invoice_number,
      orderSource: committedOrder.order_source === "direct" ? "direct" : "online",
      createdAt: new Date(committedOrder.created_at).toISOString(),
      customerName: committedOrder.customer_name,
      customerEmail: committedOrder.customer_email,
      customerPhone: committedOrder.customer_phone,
      address: addr,
      subtotalInr: Number(committedOrder.subtotal_inr),
      shippingInr: Number(committedOrder.shipping_inr),
      gstInr: Number(committedOrder.gst_inr),
      totalInr: Number(committedOrder.total_inr),
      paymentMethod: committedOrder.payment_method || "razorpay",
      onlinePaidInr: Number(committedOrder.total_inr),
      cashPaidInr: 0,
      paymentStatus: "paid",
      orderStatus: committedOrder.order_status,
      razorpayPaymentId: committedOrder.razorpay_payment_id,
      items: committedItems.map((it) => ({
        skuCode: it.sku_code,
        productName: it.product_name,
        sizeCode: it.size_code,
        colourName: it.colour_name,
        unitPriceInr: Number(it.unit_price_inr),
        quantity: Number(it.quantity),
        lineTotalInr: Number(it.line_total_inr),
      })),
    });

    invoiceSent = mailRes.sent;
    if (mailRes.sent) {
      await pool.execute(
        `UPDATE einar_orders SET invoice_sent_at = NOW() WHERE id = ?`,
        [committedOrder.id]
      );
    }
  }

  return { found: true, order: committedOrder ?? undefined, invoiceSent };
}

/**
 * Checks Razorpay API directly for a pending DB order to reconcile cross-device /
 * UPI-switch / interrupted callback completions before rendering retry or leaving pending.
 */
export async function reconcilePendingOrder(
  order: OrderRecordRow
): Promise<boolean> {
  if (
    order.payment_status === "paid" ||
    order.order_status === "cancelled" ||
    !order.razorpay_order_id
  ) {
    return order.payment_status === "paid";
  }

  try {
    const { client } = createGatewayClient();
    const payments = await client.orders.fetchPayments(order.razorpay_order_id);
    const items = payments?.items ?? [];
    const expectedPaise = Number(order.total_inr) * 100;

    for (const p of items) {
      if (Number(p.amount) !== expectedPaise || p.currency !== "INR") continue;

      if (p.status === "captured") {
        await finalizePaidOrder({
          orderId: Number(order.id),
          gatewayPaymentId: p.id,
          sessionId: "gateway-sync",
        });
        return true;
      }

      if (p.status === "authorized") {
        try {
          const captured = await client.payments.capture(
            p.id,
            expectedPaise,
            "INR"
          );
          if (captured.status === "captured") {
            await finalizePaidOrder({
              orderId: Number(order.id),
              gatewayPaymentId: p.id,
              sessionId: "gateway-capture",
            });
            return true;
          }
        } catch {
          // ignore if capture raced cleanly
        }
      }
    }
  } catch (err) {
    console.error("[Payment reconcile error]", err);
  }

  return false;
}
