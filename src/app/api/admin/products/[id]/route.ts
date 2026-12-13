import { NextResponse } from "next/server";
import { z } from "zod";
import type { RowDataPacket } from "mysql2";
import { requireAdmin } from "@/lib/auth";
import { ensureDatabaseReady } from "@/lib/bootstrap";
import { getPool } from "@/lib/db";
import { listProducts } from "@/lib/products";
import { isSafeHttpOrPathUrl } from "@/lib/popup";
import { handleApiError } from "@/lib/apiHelpers";
import { normalizeProductTags } from "@/lib/format";
import { revalidateStorefrontInventory } from "@/lib/storeRevalidation";

const ProductUpdateSchema = z.object({
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/).optional(),
  skuCode: z.string().trim().min(2).max(32).optional(),
  name: z.string().trim().min(2).max(160).optional(),
  subtitle: z.string().trim().min(2).max(190).optional(),
  description: z.string().trim().min(10).optional(),
  category: z.string().trim().min(2).max(60).optional(),
  collectionName: z.string().trim().min(2).max(80).optional(),
  fitType: z.string().trim().min(2).max(60).optional(),
  gsm: z.number().int().min(120).max(600).optional(),
  colourName: z.string().trim().min(2).max(60).optional(),
  swatchHex: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  priceInr: z.number().int().min(100).max(100000).optional(),
  compareAtInr: z.number().int().min(100).max(100000).nullable().optional(),
  badge: z.string().trim().max(120).nullable().optional(),
  primaryImage: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .refine(
      (v) => isSafeHttpOrPathUrl(v),
      "Primary image must be a valid relative path or http(s) URL."
    )
    .optional(),
  gallery: z
    .array(
      z
        .string()
        .trim()
        .min(1)
        .max(500)
        .refine(
          (v) => isSafeHttpOrPathUrl(v),
          "Gallery URLs must be valid relative paths or http(s) URLs."
        )
    )
    .min(1)
    .optional(),
  highlights: z.array(z.string().trim().min(1)).optional(),
  sizes: z.array(z.string().trim().min(1)).min(1).optional(),
  stockBySize: z.record(z.string(), z.number().int().min(0).max(10000)).optional(),
  isFeatured: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    await ensureDatabaseReady();
    await requireAdmin();
    const { id } = await ctx.params;
    const productId = Number(id);
    if (!Number.isInteger(productId) || productId <= 0) {
      return NextResponse.json({ error: "Invalid product ID." }, { status: 400 });
    }

    const body = await req.json();
    const data = ProductUpdateSchema.parse(body);

    const pool = getPool();
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [existingRows] = await conn.query<RowDataPacket[]>(
        `SELECT * FROM einar_products WHERE id = ? LIMIT 1`,
        [productId]
      );
      const curr = existingRows[0];
      if (!curr) {
        await conn.rollback();
        return NextResponse.json({ error: "Product not found." }, { status: 404 });
      }

      const nextPrice = data.priceInr ?? Number(curr.price_inr);
      const nextCompareAt =
        data.compareAtInr !== undefined
          ? data.compareAtInr
          : curr.compare_at_inr !== null && curr.compare_at_inr !== undefined
            ? Number(curr.compare_at_inr)
            : null;
      if (nextCompareAt !== null && nextCompareAt < nextPrice) {
        await conn.rollback();
        return NextResponse.json(
          { error: "Original price must be greater than or equal to offer price." },
          { status: 400 }
        );
      }

      const nextBadge =
        data.badge !== undefined ? normalizeProductTags(data.badge) : curr.badge;

      const nextColour = data.colourName ?? curr.colour_name;
      const nextSizes: string[] =
        data.sizes ??
        (typeof curr.sizes_json === "string"
          ? JSON.parse(curr.sizes_json)
          : curr.sizes_json);

      await conn.execute(
        `UPDATE einar_products SET
          slug = ?, sku_code = ?, name = ?, subtitle = ?, description = ?,
          category = ?, collection_name = ?, fit_type = ?, gsm = ?,
          colour_name = ?, swatch_hex = ?, price_inr = ?, compare_at_inr = ?,
          badge = ?, primary_image = ?, gallery_json = ?, highlights_json = ?,
          sizes_json = ?, is_featured = ?, is_active = ?
         WHERE id = ?`,
        [
          data.slug ?? curr.slug,
          data.skuCode ?? curr.sku_code,
          data.name ?? curr.name,
          data.subtitle ?? curr.subtitle,
          data.description ?? curr.description,
          data.category ?? curr.category,
          data.collectionName ?? curr.collection_name,
          data.fitType ?? curr.fit_type,
          data.gsm ?? curr.gsm,
          nextColour,
          data.swatchHex ?? curr.swatch_hex,
          nextPrice,
          nextCompareAt,
          nextBadge,
          data.primaryImage ?? curr.primary_image,
          JSON.stringify(data.gallery ?? (typeof curr.gallery_json === "string" ? JSON.parse(curr.gallery_json) : curr.gallery_json)),
          JSON.stringify(data.highlights ?? (typeof curr.highlights_json === "string" ? JSON.parse(curr.highlights_json) : curr.highlights_json)),
          JSON.stringify(nextSizes),
          data.isFeatured !== undefined ? (data.isFeatured ? 1 : 0) : curr.is_featured,
          data.isActive !== undefined ? (data.isActive ? 1 : 0) : curr.is_active,
          productId,
        ]
      );

      if (data.colourName && data.colourName !== curr.colour_name) {
        await conn.execute(
          `UPDATE einar_product_inventory SET colour_name = ? WHERE product_id = ?`,
          [nextColour, productId]
        );
        await conn.execute(
          `UPDATE einar_cart_items SET colour_name = ? WHERE product_id = ?`,
          [nextColour, productId]
        );
      }

      if (data.stockBySize) {
        for (const [sizeCode, qty] of Object.entries(data.stockBySize)) {
          await conn.execute(
            `INSERT INTO einar_product_inventory (product_id, size_code, colour_name, stock_qty, low_stock_threshold)
             VALUES (?, ?, ?, ?, 5)
             ON DUPLICATE KEY UPDATE stock_qty = VALUES(stock_qty)`,
            [productId, sizeCode, nextColour, qty]
          );
        }
      }

      await conn.commit();
      revalidateStorefrontInventory();
      const products = await listProducts({ includeInactive: true });
      return NextResponse.json({ products });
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

export async function DELETE(
  _req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    await ensureDatabaseReady();
    await requireAdmin();
    const { id } = await ctx.params;
    const productId = Number(id);
    if (!Number.isInteger(productId) || productId <= 0) {
      return NextResponse.json({ error: "Invalid product ID." }, { status: 400 });
    }

    const pool = getPool();
    const [orderUse] = await pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS cnt FROM einar_order_items WHERE product_id = ?`,
      [productId]
    );

    if (Number(orderUse[0]?.cnt ?? 0) > 0) {
      await pool.execute(
        `UPDATE einar_products SET is_active = 0, is_featured = 0 WHERE id = ?`,
        [productId]
      );
      const products = await listProducts({ includeInactive: true });
      return NextResponse.json({
        archived: true,
        message: "Product has past orders so it was archived instead of permanently deleted.",
        products,
      });
    }

    await pool.execute(`DELETE FROM einar_products WHERE id = ?`, [productId]);
    const products = await listProducts({ includeInactive: true });
    return NextResponse.json({ deleted: true, products });
  } catch (err) {
    return handleApiError(err);
  }
}
