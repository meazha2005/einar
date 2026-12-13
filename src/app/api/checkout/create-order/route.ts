import { NextResponse } from "next/server";
import { z } from "zod";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { requireUser } from "@/lib/auth";
import { ensureDatabaseReady } from "@/lib/bootstrap";
import { getPool } from "@/lib/db";
import { calculateOrderTotals, getIndianOrderDateStamp } from "@/lib/format";
import { createGatewayClient } from "@/lib/orderPayment";
import { handleApiError } from "@/lib/apiHelpers";

const AddressInputSchema = z.object({
  recipientName: z.string().trim().min(2).max(120),
  phone: z.string().trim().regex(/^[0-9+\-\s]{8,20}$/, "Valid phone number is required."),
  line1: z.string().trim().min(4).max(255),
  line2: z.string().trim().max(255).optional().default(""),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  pincode: z.string().trim().regex(/^\d{6}$/, "Valid 6-digit PIN code is required."),
  saveAddress: z.boolean().optional().default(true),
});

const CreateOrderSchema = z.object({
  addressId: z.number().int().positive().optional(),
  address: AddressInputSchema.optional(),
  sessionId: z.string().trim().max(64).optional(),
  notes: z.string().trim().max(255).optional(),
});

interface CartVerifyRow extends RowDataPacket {
  product_id: number;
  sku_code: string;
  name: string;
  primary_image: string;
  price_inr: number;
  size_code: string;
  colour_name: string;
  quantity: number;
  stock_qty: number | null;
}

export async function POST(req: Request) {
  try {
    await ensureDatabaseReady();
    const user = await requireUser();
    const body = await req.json();
    const data = CreateOrderSchema.parse(body);

    const pool = getPool();
    const conn = await pool.getConnection();

    try {
      await conn.beginTransaction();

      // Resolve shipping address
      let shippingAddress: {
        recipientName: string;
        phone: string;
        line1: string;
        line2: string;
        city: string;
        state: string;
        pincode: string;
      } | null = null;

      if (data.addressId) {
        const [addrRows] = await conn.query<RowDataPacket[]>(
          `SELECT * FROM einar_addresses WHERE id = ? AND user_id = ? LIMIT 1`,
          [data.addressId, user.id]
        );
        const a = addrRows[0];
        if (a) {
          shippingAddress = {
            recipientName: a.recipient_name,
            phone: a.phone,
            line1: a.line1,
            line2: a.line2 || "",
            city: a.city,
            state: a.state,
            pincode: a.pincode,
          };
        }
      } else if (data.address) {
        shippingAddress = {
          recipientName: data.address.recipientName,
          phone: data.address.phone,
          line1: data.address.line1,
          line2: data.address.line2,
          city: data.address.city,
          state: data.address.state,
          pincode: data.address.pincode,
        };
        if (data.address.saveAddress) {
          const [countRows] = await conn.query<RowDataPacket[]>(
            `SELECT COUNT(*) AS cnt FROM einar_addresses WHERE user_id = ?`,
            [user.id]
          );
          const isFirst = Number(countRows[0]?.cnt ?? 0) === 0;
          await conn.execute(
            `INSERT INTO einar_addresses (user_id, label, recipient_name, phone, line1, line2, city, state, pincode, is_default)
             VALUES (?, 'Home', ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              user.id,
              shippingAddress.recipientName,
              shippingAddress.phone,
              shippingAddress.line1,
              shippingAddress.line2,
              shippingAddress.city,
              shippingAddress.state,
              shippingAddress.pincode,
              isFirst ? 1 : 0,
            ]
          );
        }
      }

      if (!shippingAddress) {
        await conn.rollback();
        return NextResponse.json(
          { error: "Please select or enter a valid delivery address." },
          { status: 400 }
        );
      }

      // Fetch live cart items with server prices and stock
      const [cartRows] = await conn.query<CartVerifyRow[]>(
        `SELECT c.product_id, c.size_code, p.colour_name, c.quantity,
                p.sku_code, p.name, p.primary_image, p.price_inr,
                COALESCE(inv_exact.stock_qty, inv_prod.stock_qty) AS stock_qty
         FROM einar_cart_items c
         JOIN einar_products p ON p.id = c.product_id
         LEFT JOIN einar_product_inventory inv_exact
           ON inv_exact.product_id = c.product_id AND inv_exact.size_code = c.size_code AND inv_exact.colour_name = c.colour_name
         LEFT JOIN einar_product_inventory inv_prod
           ON inv_prod.product_id = c.product_id AND inv_prod.size_code = c.size_code AND inv_prod.colour_name = p.colour_name
         WHERE c.user_id = ? AND p.is_active = 1`,
        [user.id]
      );

      if (cartRows.length === 0) {
        await conn.rollback();
        return NextResponse.json(
          { error: "Your shopping bag is empty." },
          { status: 400 }
        );
      }

      for (const item of cartRows) {
        const stock = Number(item.stock_qty ?? 0);
        if (stock < Number(item.quantity)) {
          await conn.rollback();
          return NextResponse.json(
            {
              error: `Only ${Math.max(0, stock)} left for ${item.name} (${item.size_code}). Please adjust your bag.`,
            },
            { status: 400 }
          );
        }
      }

      const subtotalInr = cartRows.reduce(
        (sum, r) => sum + Number(r.price_inr) * Number(r.quantity),
        0
      );
      const totals = calculateOrderTotals(subtotalInr, shippingAddress.state);

      const now = new Date();
      const stamp = getIndianOrderDateStamp(now);
      const suffix = Math.floor(1000 + Math.random() * 9000);
      const orderNumber = `EIN-${stamp}-${suffix}`;
      const invoiceNumber = `INV-${orderNumber}`;

      const { keyId, client } = createGatewayClient();

      let rzpOrder: { id: string };
      try {
        rzpOrder = await client.orders.create({
          amount: totals.totalInr * 100,
          currency: "INR",
          receipt: orderNumber,
          notes: {
            orderNumber,
            customerEmail: user.email,
          },
        });
      } catch (rzpErr) {
        await conn.rollback();
        const desc =
          (rzpErr as { error?: { description?: string } })?.error?.description ||
          (rzpErr instanceof Error ? rzpErr.message : "Payment gateway unavailable.");
        return NextResponse.json(
          { error: `Payment gateway error: ${desc}` },
          { status: 502 }
        );
      }

      const [orderInsert] = await conn.execute<ResultSetHeader>(
        `INSERT INTO einar_orders
          (order_number, invoice_number, user_id, customer_name, customer_email, customer_phone, shipping_address_json,
           subtotal_inr, shipping_inr, gst_inr, total_inr, payment_method, payment_status, order_status, inventory_deducted, razorpay_order_id, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'razorpay', 'pending', 'pending', 0, ?, ?)`,
        [
          orderNumber,
          invoiceNumber,
          user.id,
          shippingAddress.recipientName,
          user.email,
          shippingAddress.phone,
          JSON.stringify(shippingAddress),
          totals.subtotalInr,
          totals.shippingInr,
          totals.gstInr,
          totals.totalInr,
          rzpOrder.id,
          data.notes ?? null,
        ]
      );

      const orderId = Number(orderInsert.insertId);

      for (const item of cartRows) {
        const unitPrice = Number(item.price_inr);
        const qty = Number(item.quantity);
        await conn.execute(
          `INSERT INTO einar_order_items
            (order_id, product_id, sku_code, product_name, product_image, size_code, colour_name, unit_price_inr, quantity, line_total_inr)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            orderId,
            item.product_id,
            item.sku_code,
            item.name,
            String(item.primary_image || "").slice(0, 500),
            item.size_code,
            item.colour_name,
            unitPrice,
            qty,
            unitPrice * qty,
          ]
        );
      }

      if (data.sessionId) {
        await conn.execute(
          `INSERT INTO einar_analytics_events (event_type, page_path, user_id, session_id, metadata_json)
           VALUES ('checkout_start', '/checkout', ?, ?, ?)`,
          [
            user.id,
            data.sessionId,
            JSON.stringify({ orderId, totalInr: totals.totalInr }),
          ]
        );
      }

      await conn.commit();

      return NextResponse.json({
        orderId,
        orderNumber,
        invoiceNumber,
        razorpayOrderId: rzpOrder.id,
        amountPaise: totals.totalInr * 100,
        currency: "INR",
        keyId,
        prefill: {
          name: shippingAddress.recipientName,
          email: user.email,
          contact: shippingAddress.phone,
        },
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
