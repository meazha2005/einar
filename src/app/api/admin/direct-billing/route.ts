import { NextResponse } from "next/server";
import { z } from "zod";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { requireAdmin } from "@/lib/auth";
import { ensureDatabaseReady } from "@/lib/bootstrap";
import { getPool } from "@/lib/db";
import {
  calculateOrderTotals,
  getIndianOrderDateStamp,
} from "@/lib/format";
import {
  deductOrderInventoryInTx,
  type OrderItemRecordRow,
  type OrderRecordRow,
} from "@/lib/orderPayment";
import { sendOrderInvoiceEmail } from "@/lib/invoice";
import { handleApiError } from "@/lib/apiHelpers";
import { revalidateStorefrontInventory } from "@/lib/storeRevalidation";

const DirectItemSchema = z.object({
  productId: z.number().int().positive(),
  sizeCode: z.string().trim().min(1).max(12),
  quantity: z.number().int().min(1).max(100),
});

const DirectBillingSchema = z.object({
  customerName: z
    .string()
    .trim()
    .min(2, "Customer name must be at least 2 characters.")
    .max(120),
  customerPhone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{8,20}$/, "Valid customer phone number is required."),
  customerEmail: z
    .string()
    .trim()
    .max(190)
    .optional()
    .default("")
    .transform((v) => v.toLowerCase())
    .refine(
      (v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
      "Enter a valid email address or leave blank."
    ),
  isPickup: z.boolean().optional().default(false),
  address: z
    .object({
      line1: z.string().trim().max(255).optional().default(""),
      line2: z.string().trim().max(255).optional().default(""),
      city: z.string().trim().max(100).optional().default(""),
      state: z.string().trim().max(100).optional().default(""),
      pincode: z
        .string()
        .trim()
        .max(10)
        .optional()
        .default("")
        .refine(
          (v) => v === "" || /^\d{6}$/.test(v),
          "PIN code must be 6 digits if provided."
        ),
    })
    .optional()
    .default({
      line1: "",
      line2: "",
      city: "",
      state: "",
      pincode: "",
    }),
  shippingInr: z.number().int().min(0).max(10000).optional(),
  items: z.array(DirectItemSchema).min(1, "Add at least one product to the bill."),
  paymentMethod: z.enum(["online", "cash", "split"]),
  onlinePaidInr: z.number().int().min(0).max(10000000).optional().default(0),
  cashPaidInr: z.number().int().min(0).max(10000000).optional().default(0),
  paymentReference: z.string().trim().max(80).optional().default(""),
  orderStatus: z
    .enum(["confirmed", "packed", "shipped", "delivered"])
    .optional(),
  notes: z.string().trim().max(255).optional().default(""),
  sendEmail: z.boolean().optional().default(true),
});

interface ProductRow extends RowDataPacket {
  id: number;
  sku_code: string;
  name: string;
  primary_image: string;
  colour_name: string;
  price_inr: number;
  is_active: number;
}

interface InvLockRow extends RowDataPacket {
  id: number;
  colour_name: string;
  stock_qty: number;
}

export async function POST(req: Request) {
  try {
    await requireAdmin();
    await ensureDatabaseReady();
    const body = await req.json();
    const data = DirectBillingSchema.parse(body);

    // Aggregate duplicate product+size rows cleanly before inventory check
    const mergedMap = new Map<string, { productId: number; sizeCode: string; quantity: number }>();
    for (const item of data.items) {
      const size = item.sizeCode.trim().toUpperCase();
      const key = `${item.productId}:${size}`;
      const existing = mergedMap.get(key);
      if (existing) {
        existing.quantity += item.quantity;
      } else {
        mergedMap.set(key, {
          productId: item.productId,
          sizeCode: size,
          quantity: item.quantity,
        });
      }
    }
    const mergedItems = Array.from(mergedMap.values()).sort(
      (a, b) => a.productId - b.productId || a.sizeCode.localeCompare(b.sizeCode)
    );

    const pool = getPool();
    const conn = await pool.getConnection();

    let createdOrderId = 0;
    let orderNumber = "";
    let invoiceNumber = "";
    let createdAtIso = "";
    let finalSubtotal = 0;
    let finalShipping = 0;
    let finalTotal = 0;
    let finalOnlinePaid = 0;
    let finalCashPaid = 0;
    let resolvedPaymentMethod: "online" | "cash" | "split" = data.paymentMethod;
    let resolvedPaymentStatus: "paid" | "partial" = "paid";
    const resolvedOrderStatus =
      data.orderStatus ?? (data.isPickup ? "delivered" : "confirmed");
    let resolvedShippingAddress = {
      recipientName: data.customerName,
      phone: data.customerPhone,
      line1: data.address.line1 || (data.isPickup ? "In-Store / Direct Counter Pickup" : "Direct Billing"),
      line2: data.address.line2 || "",
      city: data.address.city || "",
      state: data.address.state || "",
      pincode: data.address.pincode || "",
    };
    const committedItems: {
      productId: number;
      skuCode: string;
      productName: string;
      productImage: string;
      sizeCode: string;
      colourName: string;
      unitPriceInr: number;
      quantity: number;
      lineTotalInr: number;
    }[] = [];

    try {
      await conn.beginTransaction();

      // Verify & lock inventory rows for all bill items
      for (const reqItem of mergedItems) {
        const [prodRows] = await conn.query<ProductRow[]>(
          `SELECT id, sku_code, name, primary_image, colour_name, price_inr, is_active
           FROM einar_products WHERE id = ? LIMIT 1`,
          [reqItem.productId]
        );
        const prod = prodRows[0];
        if (!prod) {
          await conn.rollback();
          return NextResponse.json(
            { error: `Product #${reqItem.productId} not found.` },
            { status: 404 }
          );
        }

        const [invRows] = await conn.query<InvLockRow[]>(
          `SELECT id, colour_name, stock_qty
           FROM einar_product_inventory
           WHERE product_id = ? AND size_code = ?
           ORDER BY (colour_name = ?) DESC
           LIMIT 1 FOR UPDATE`,
          [reqItem.productId, reqItem.sizeCode, prod.colour_name]
        );
        const inv = invRows[0];
        const available = Number(inv?.stock_qty ?? 0);
        if (!inv || available < reqItem.quantity) {
          await conn.rollback();
          return NextResponse.json(
            {
              error: `Insufficient stock for ${prod.name} (${reqItem.sizeCode}). Available: ${Math.max(0, available)}, requested: ${reqItem.quantity}.`,
            },
            { status: 409 }
          );
        }

        const unitPrice = Number(prod.price_inr);
        committedItems.push({
          productId: Number(prod.id),
          skuCode: prod.sku_code,
          productName: prod.name,
          productImage: String(prod.primary_image || "").slice(0, 500),
          sizeCode: reqItem.sizeCode,
          colourName: inv.colour_name || prod.colour_name,
          unitPriceInr: unitPrice,
          quantity: reqItem.quantity,
          lineTotalInr: unitPrice * reqItem.quantity,
        });
      }

      finalSubtotal = committedItems.reduce((s, it) => s + it.lineTotalInr, 0);

      if (typeof data.shippingInr === "number") {
        finalShipping = data.shippingInr;
      } else if (data.isPickup || !data.address.state) {
        finalShipping = 0;
      } else {
        finalShipping = calculateOrderTotals(
          finalSubtotal,
          data.address.state
        ).shippingInr;
      }

      finalTotal = finalSubtotal + finalShipping;

      if (data.paymentMethod === "online") {
        finalOnlinePaid =
          data.onlinePaidInr > 0 && data.onlinePaidInr <= finalTotal
            ? data.onlinePaidInr
            : finalTotal;
        finalCashPaid = 0;
      } else if (data.paymentMethod === "cash") {
        finalOnlinePaid = 0;
        finalCashPaid =
          data.cashPaidInr > 0 && data.cashPaidInr <= finalTotal
            ? data.cashPaidInr
            : finalTotal;
      } else {
        finalOnlinePaid = data.onlinePaidInr;
        finalCashPaid = data.cashPaidInr;
      }

      const collected = finalOnlinePaid + finalCashPaid;
      if (collected <= 0) {
        await conn.rollback();
        return NextResponse.json(
          { error: "Enter at least ₹1 collected via Online or Cash." },
          { status: 400 }
        );
      }
      if (collected > finalTotal) {
        await conn.rollback();
        return NextResponse.json(
          {
            error: `Online + Cash total (₹${collected}) cannot exceed bill total (₹${finalTotal}).`,
          },
          { status: 400 }
        );
      }

      resolvedPaymentMethod =
        finalOnlinePaid > 0 && finalCashPaid > 0
          ? "split"
          : finalCashPaid > 0
            ? "cash"
            : "online";
      resolvedPaymentStatus = collected >= finalTotal ? "paid" : "partial";

      // Link order to matching registered customer account if email exists
      let matchedUserId: number | null = null;
      if (data.customerEmail) {
        const [userRows] = await conn.query<RowDataPacket[]>(
          `SELECT id FROM einar_users WHERE email = ? LIMIT 1`,
          [data.customerEmail]
        );
        if (userRows[0]?.id) {
          matchedUserId = Number(userRows[0].id);
        }
      }

      const stamp = getIndianOrderDateStamp(new Date());
      const suffix = Math.floor(1000 + Math.random() * 9000);
      orderNumber = `EIN-DB-${stamp}-${suffix}`;
      invoiceNumber = `INV-${orderNumber}`;

      resolvedShippingAddress = {
        recipientName: data.customerName,
        phone: data.customerPhone,
        line1:
          data.address.line1 ||
          (data.isPickup
            ? "In-Store / Direct Counter Pickup"
            : "Direct Billing"),
        line2: data.address.line2 || "",
        city: data.address.city || "",
        state: data.address.state || "",
        pincode: data.address.pincode || "",
      };

      const [orderInsert] = await conn.execute<ResultSetHeader>(
        `INSERT INTO einar_orders
          (order_number, invoice_number, order_source, user_id, customer_name, customer_email, customer_phone,
           shipping_address_json, subtotal_inr, shipping_inr, gst_inr, total_inr, online_paid_inr, cash_paid_inr,
           payment_method, payment_status, order_status, inventory_deducted, razorpay_payment_id, notes)
         VALUES (?, ?, 'direct', ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
        [
          orderNumber,
          invoiceNumber,
          matchedUserId,
          data.customerName,
          data.customerEmail,
          data.customerPhone,
          JSON.stringify(resolvedShippingAddress),
          finalSubtotal,
          finalShipping,
          finalTotal,
          finalOnlinePaid,
          finalCashPaid,
          resolvedPaymentMethod,
          resolvedPaymentStatus,
          resolvedOrderStatus,
          data.paymentReference.trim() || null,
          data.notes.trim() || null,
        ]
      );

      createdOrderId = Number(orderInsert.insertId);
      const txOrderItems: OrderItemRecordRow[] = [];

      for (const it of committedItems) {
        await conn.execute(
          `INSERT INTO einar_order_items
            (order_id, product_id, sku_code, product_name, product_image, size_code, colour_name,
             unit_price_inr, quantity, line_total_inr)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            createdOrderId,
            it.productId,
            it.skuCode,
            it.productName,
            it.productImage,
            it.sizeCode,
            it.colourName,
            it.unitPriceInr,
            it.quantity,
            it.lineTotalInr,
          ]
        );
        txOrderItems.push({
          id: 0,
          order_id: createdOrderId,
          product_id: it.productId,
          sku_code: it.skuCode,
          product_name: it.productName,
          product_image: it.productImage,
          size_code: it.sizeCode,
          colour_name: it.colourName,
          unit_price_inr: it.unitPriceInr,
          quantity: it.quantity,
          line_total_inr: it.lineTotalInr,
        } as OrderItemRecordRow);
      }

      const [lockedOrderRows] = await conn.query<OrderRecordRow[]>(
        `SELECT * FROM einar_orders WHERE id = ? LIMIT 1 FOR UPDATE`,
        [createdOrderId]
      );
      if (lockedOrderRows[0]) {
        await deductOrderInventoryInTx(conn, lockedOrderRows[0], txOrderItems);
        createdAtIso = new Date(lockedOrderRows[0].created_at).toISOString();
      } else {
        createdAtIso = new Date().toISOString();
      }

      await conn.commit();
      revalidateStorefrontInventory();
    } catch (innerErr) {
      await conn.rollback();
      throw innerErr;
    } finally {
      conn.release();
    }

    let invoiceSent = false;
    let mailError: string | undefined;

    if (data.sendEmail && data.customerEmail) {
      const mailRes = await sendOrderInvoiceEmail({
        orderNumber,
        invoiceNumber,
        orderSource: "direct",
        createdAt: createdAtIso,
        customerName: data.customerName,
        customerEmail: data.customerEmail,
        customerPhone: data.customerPhone,
        address: resolvedShippingAddress,
        subtotalInr: finalSubtotal,
        shippingInr: finalShipping,
        gstInr: 0,
        totalInr: finalTotal,
        paymentMethod: resolvedPaymentMethod,
        onlinePaidInr: finalOnlinePaid,
        cashPaidInr: finalCashPaid,
        paymentStatus: resolvedPaymentStatus,
        orderStatus: resolvedOrderStatus,
        razorpayPaymentId: data.paymentReference.trim() || null,
        items: committedItems,
      });
      invoiceSent = mailRes.sent;
      mailError = mailRes.error;

      if (mailRes.sent) {
        await pool.execute(
          `UPDATE einar_orders SET invoice_sent_at = NOW() WHERE id = ?`,
          [createdOrderId]
        );
      }
    }

    return NextResponse.json(
      {
        order: {
          id: createdOrderId,
          orderNumber,
          invoiceNumber,
          orderSource: "direct",
          customerName: data.customerName,
          customerEmail: data.customerEmail,
          customerPhone: data.customerPhone,
          shippingAddress: resolvedShippingAddress,
          subtotalInr: finalSubtotal,
          shippingInr: finalShipping,
          totalInr: finalTotal,
          onlinePaidInr: finalOnlinePaid,
          cashPaidInr: finalCashPaid,
          balanceDueInr: Math.max(0, finalTotal - (finalOnlinePaid + finalCashPaid)),
          paymentMethod: resolvedPaymentMethod,
          paymentStatus: resolvedPaymentStatus,
          orderStatus: resolvedOrderStatus,
          razorpayPaymentId: data.paymentReference.trim() || null,
          createdAt: createdAtIso,
          items: committedItems,
        },
        invoiceSent,
        mailError,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
