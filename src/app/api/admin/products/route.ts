import { NextResponse } from "next/server";
import { z } from "zod";
import type { ResultSetHeader } from "mysql2";
import { requireAdmin } from "@/lib/auth";
import { ensureDatabaseReady } from "@/lib/bootstrap";
import { getPool } from "@/lib/db";
import { listProducts } from "@/lib/products";
import { isSafeHttpOrPathUrl } from "@/lib/popup";
import { handleApiError } from "@/lib/apiHelpers";
import { normalizeProductTags } from "@/lib/format";
import { revalidateStorefrontInventory } from "@/lib/storeRevalidation";

const ProductCreateSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9-]+$/, "Slug must contain lowercase letters, numbers, or hyphens."),
  skuCode: z.string().trim().min(2).max(32),
  name: z.string().trim().min(2).max(160),
  subtitle: z.string().trim().min(2).max(190),
  description: z.string().trim().min(10),
  category: z.string().trim().min(2).max(60),
  collectionName: z.string().trim().min(2).max(80).default("Monolith Drop 01"),
  fitType: z.string().trim().min(2).max(60).default("Relaxed Boxy"),
  gsm: z.number().int().min(120).max(600).default(320),
  colourName: z.string().trim().min(2).max(60),
  swatchHex: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).default("#111215"),
  priceInr: z.number().int().min(100).max(100000),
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
    ),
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
    .min(1),
  highlights: z.array(z.string().trim().min(1)).default([]),
  sizes: z.array(z.string().trim().min(1)).min(1),
  stockBySize: z.record(z.string(), z.number().int().min(0).max(10000)).default({}),
  isFeatured: z.boolean().default(true),
  isActive: z.boolean().default(true),
});

export async function GET() {
  try {
    await requireAdmin();
    await ensureDatabaseReady();
    const products = await listProducts({ includeInactive: true });
    return NextResponse.json({ products });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    await ensureDatabaseReady();
    await requireAdmin();
    const body = await req.json();
    const data = ProductCreateSchema.parse(body);
    if (
      data.compareAtInr !== null &&
      data.compareAtInr !== undefined &&
      data.compareAtInr < data.priceInr
    ) {
      return NextResponse.json(
        { error: "Original price must be greater than or equal to offer price." },
        { status: 400 }
      );
    }

    const normalizedBadge = normalizeProductTags(data.badge);

    const pool = getPool();
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [res] = await conn.execute<ResultSetHeader>(
        `INSERT INTO einar_products
          (slug, sku_code, name, subtitle, description, category, collection_name, fit_type, gsm,
           colour_name, swatch_hex, price_inr, compare_at_inr, badge, primary_image, gallery_json,
           highlights_json, sizes_json, is_featured, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          data.slug,
          data.skuCode,
          data.name,
          data.subtitle,
          data.description,
          data.category,
          data.collectionName,
          data.fitType,
          data.gsm,
          data.colourName,
          data.swatchHex,
          data.priceInr,
          data.compareAtInr ?? null,
          normalizedBadge,
          data.primaryImage,
          JSON.stringify(data.gallery),
          JSON.stringify(data.highlights),
          JSON.stringify(data.sizes),
          data.isFeatured ? 1 : 0,
          data.isActive ? 1 : 0,
        ]
      );

      const productId = Number(res.insertId);
      for (const size of data.sizes) {
        const qty = data.stockBySize[size] ?? 10;
        await conn.execute(
          `INSERT INTO einar_product_inventory (product_id, size_code, colour_name, stock_qty, low_stock_threshold)
           VALUES (?, ?, ?, ?, 5)`,
          [productId, size, data.colourName, qty]
        );
      }

      await conn.commit();
      revalidateStorefrontInventory();
      const products = await listProducts({ includeInactive: true });
      return NextResponse.json({ productId, products }, { status: 201 });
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
