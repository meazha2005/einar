import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { ensureDatabaseReady } from "@/lib/bootstrap";
import { executeSql } from "@/lib/db";
import { isSafeHttpOrPathUrl } from "@/lib/popup";
import { listHeroBanners } from "@/lib/heroBanners";
import { handleApiError } from "@/lib/apiHelpers";
import { revalidateStorefrontInventory } from "@/lib/storeRevalidation";

const HeroBannerCreateSchema = z.object({
  title: z.string().trim().max(180).default(""),
  imageUrl: z
    .string()
    .trim()
    .min(1, "Banner image is required.")
    .max(500)
    .refine(
      (v) => isSafeHttpOrPathUrl(v),
      "Image URL must start with https://, http://, or /."
    ),
  redirectUrl: z
    .string()
    .trim()
    .max(500)
    .default("/shop")
    .transform((v) => v || "/shop")
    .refine(
      (v) => isSafeHttpOrPathUrl(v),
      "Redirect link must start with /, #, https://, or http://."
    ),
  sortOrder: z.number().int().min(0).max(9999).default(1),
  isActive: z.boolean().default(true),
});

export async function GET() {
  try {
    await requireAdmin();
    const banners = await listHeroBanners();
    return NextResponse.json({ banners });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    await requireAdmin();
    await ensureDatabaseReady();

    const body = await req.json();
    const data = HeroBannerCreateSchema.parse(body);

    const res = await executeSql(
      `INSERT INTO einar_hero_banners (title, image_url, redirect_url, sort_order, is_active)
       VALUES (?, ?, ?, ?, ?)`,
      [
        data.title,
        data.imageUrl,
        data.redirectUrl,
        data.sortOrder,
        data.isActive ? 1 : 0,
      ]
    );

    revalidateStorefrontInventory();
    const banners = await listHeroBanners();
    return NextResponse.json(
      { ok: true, bannerId: Number(res.insertId), banners },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
