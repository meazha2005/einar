import { NextResponse } from "next/server";
import { z } from "zod";
import type { RowDataPacket } from "mysql2";
import { requireUser } from "@/lib/auth";
import { ensureDatabaseReady } from "@/lib/bootstrap";
import { executeSql, queryRows } from "@/lib/db";
import { handleApiError } from "@/lib/apiHelpers";

interface CartJoinRow extends RowDataPacket {
  cart_id: number;
  product_id: number;
  size_code: string;
  colour_name: string;
  quantity: number;
  slug: string;
  sku_code: string;
  name: string;
  subtitle: string;
  price_inr: number;
  gsm: number;
  fit_type: string;
  swatch_hex: string;
  primary_image: string;
  stock_qty: number | null;
}

const AddCartSchema = z.object({
  productId: z.number().int().positive(),
  sizeCode: z.string().trim().min(1).max(12),
  colourName: z.string().trim().min(1).max(60).optional(),
  quantity: z.number().int().min(1).max(20).default(1),
});

const MergeCartSchema = z.object({
  mergeItems: z.array(AddCartSchema).max(30),
});

const UpdateCartSchema = z.object({
  productId: z.number().int().positive(),
  sizeCode: z.string().trim().min(1).max(12),
  colourName: z.string().trim().min(1).max(60),
  quantity: z.number().int().min(0).max(20),
});

async function fetchUserCart(userId: number) {
  const rows = await queryRows<CartJoinRow>(
    `SELECT c.id AS cart_id, c.product_id, c.size_code, c.colour_name, c.quantity,
            p.slug, p.sku_code, p.name, p.subtitle, p.price_inr, p.gsm, p.fit_type, p.swatch_hex, p.primary_image,
            COALESCE(inv_exact.stock_qty, inv_prod.stock_qty) AS stock_qty
     FROM einar_cart_items c
     JOIN einar_products p ON p.id = c.product_id
     LEFT JOIN einar_product_inventory inv_exact
       ON inv_exact.product_id = c.product_id AND inv_exact.size_code = c.size_code AND inv_exact.colour_name = c.colour_name
     LEFT JOIN einar_product_inventory inv_prod
       ON inv_prod.product_id = c.product_id AND inv_prod.size_code = c.size_code AND inv_prod.colour_name = p.colour_name
     WHERE c.user_id = ? AND p.is_active = 1
     ORDER BY c.created_at DESC`,
    [userId]
  );

  return rows.map((r) => ({
    id: Number(r.cart_id),
    productId: Number(r.product_id),
    slug: r.slug,
    skuCode: r.sku_code,
    name: r.name,
    subtitle: r.subtitle,
    sizeCode: r.size_code,
    colourName: r.colour_name,
    swatchHex: r.swatch_hex,
    gsm: Number(r.gsm),
    fitType: r.fit_type,
    primaryImage: r.primary_image,
    priceInr: Number(r.price_inr),
    quantity: Number(r.quantity),
    availableStock: Math.max(0, Number(r.stock_qty ?? 0)),
  }));
}

export async function GET() {
  try {
    const user = await requireUser();
    await ensureDatabaseReady();
    const items = await fetchUserCart(user.id);
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    await ensureDatabaseReady();
    const user = await requireUser();
    const body = await req.json();

    const itemsToAdd =
      "mergeItems" in body
        ? MergeCartSchema.parse(body).mergeItems
        : [AddCartSchema.parse(body)];

    for (const item of itemsToAdd) {
      interface ProdCheckRow extends RowDataPacket {
        id: number;
        colour_name: string;
        stock_qty: number | null;
      }
      const prodRows = await queryRows<ProdCheckRow>(
        `SELECT p.id, p.colour_name, inv.stock_qty
         FROM einar_products p
         LEFT JOIN einar_product_inventory inv
           ON inv.product_id = p.id AND inv.size_code = ? AND inv.colour_name = COALESCE(?, p.colour_name)
         WHERE p.id = ? AND p.is_active = 1
         LIMIT 1`,
        [item.sizeCode, item.colourName ?? null, item.productId]
      );
      const prod = prodRows[0];
      if (!prod) continue;

      const resolvedColour = item.colourName || prod.colour_name;
      const available = Math.max(0, Number(prod.stock_qty ?? 0));
      if (available <= 0) {
        if (!("mergeItems" in body)) {
          return NextResponse.json(
            { error: `Size ${item.sizeCode} is currently out of stock.` },
            { status: 400 }
          );
        }
        continue;
      }

      const existingRows = await queryRows<RowDataPacket>(
        `SELECT quantity FROM einar_cart_items
         WHERE user_id = ? AND product_id = ? AND size_code = ? AND colour_name = ? LIMIT 1`,
        [user.id, item.productId, item.sizeCode, resolvedColour]
      );

      const currentQty = existingRows[0] ? Number(existingRows[0].quantity) : 0;
      const targetQty = Math.min(available, currentQty + item.quantity);

      await executeSql(
        `INSERT INTO einar_cart_items (user_id, product_id, size_code, colour_name, quantity)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE quantity = VALUES(quantity)`,
        [user.id, item.productId, item.sizeCode, resolvedColour, targetQty]
      );
    }

    const items = await fetchUserCart(user.id);
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    await ensureDatabaseReady();
    const user = await requireUser();
    const body = await req.json();
    const data = UpdateCartSchema.parse(body);

    if (data.quantity === 0) {
      await executeSql(
        `DELETE FROM einar_cart_items
         WHERE user_id = ? AND product_id = ? AND size_code = ? AND colour_name = ?`,
        [user.id, data.productId, data.sizeCode, data.colourName]
      );
    } else {
      const invRows = await queryRows<RowDataPacket>(
        `SELECT stock_qty FROM einar_product_inventory
         WHERE product_id = ? AND size_code = ?
         ORDER BY (colour_name = ?) DESC, id ASC
         LIMIT 1`,
        [data.productId, data.sizeCode, data.colourName]
      );
      const maxStock = Math.max(0, Number(invRows[0]?.stock_qty ?? 0));
      if (maxStock <= 0) {
        return NextResponse.json(
          { error: "This size is now out of stock." },
          { status: 400 }
        );
      }
      const nextQty = Math.min(maxStock, data.quantity);
      await executeSql(
        `UPDATE einar_cart_items SET quantity = ?
         WHERE user_id = ? AND product_id = ? AND size_code = ? AND colour_name = ?`,
        [nextQty, user.id, data.productId, data.sizeCode, data.colourName]
      );
    }

    const items = await fetchUserCart(user.id);
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    await ensureDatabaseReady();
    const user = await requireUser();
    const url = new URL(req.url);
    const clear = url.searchParams.get("clear") === "1";

    if (clear) {
      await executeSql(`DELETE FROM einar_cart_items WHERE user_id = ?`, [
        user.id,
      ]);
    } else {
      const productId = Number(url.searchParams.get("productId"));
      const sizeCode = url.searchParams.get("sizeCode");
      const colourName = url.searchParams.get("colourName");
      if (!productId || !sizeCode || !colourName) {
        return NextResponse.json(
          { error: "Missing cart item identifiers." },
          { status: 400 }
        );
      }
      await executeSql(
        `DELETE FROM einar_cart_items
         WHERE user_id = ? AND product_id = ? AND size_code = ? AND colour_name = ?`,
        [user.id, productId, sizeCode, colourName]
      );
    }

    const items = await fetchUserCart(user.id);
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}
