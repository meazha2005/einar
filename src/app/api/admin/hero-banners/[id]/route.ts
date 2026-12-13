import { NextResponse } from "next/server";
import { z } from "zod";
import type { RowDataPacket } from "mysql2";
import { requireAdmin } from "@/lib/auth";
import { ensureDatabaseReady } from "@/lib/bootstrap";
import { executeSql, queryRows } from "@/lib/db";
import { isSafeHttpOrPathUrl } from "@/lib/popup";
import { listHeroBanners } from "@/lib/heroBanners";
import { handleApiError } from "@/lib/apiHelpers";
import { revalidateStorefrontInventory } from "@/lib/storeRevalidation";

const HeroBannerUpdateSchema = z.object({
  title: z.string().trim().max(180).optional(),
  imageUrl: z
    .string()
    .trim()
    .min(1, "Banner image is required.")
    .max(500)
    .refine(
      (v) => isSafeHttpOrPathUrl(v),
      "Image URL must start with https://, http://, or /."
    )
    .optional(),
  redirectUrl: z
    .string()
    .trim()
    .max(500)
    .transform((v) => v || "/shop")
    .refine(
      (v) => isSafeHttpOrPathUrl(v),
      "Redirect link must start with /, #, https://, or http://."
    )
    .optional(),
  sortOrder: z.number().int().min(0).max(9999).optional(),
  isActive: z.boolean().optional(),
});

interface ExistingBannerRow extends RowDataPacket {
  id: number;
  title: string;
  image_url: string;
  redirect_url: string;
  sort_order: number;
  is_active: number;
}

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    await ensureDatabaseReady();
    const { id } = await ctx.params;
    const bannerId = Number(id);
    if (!Number.isInteger(bannerId) || bannerId <= 0) {
      return NextResponse.json({ error: "Invalid banner ID." }, { status: 400 });
    }

    const body = await req.json();
    const data = HeroBannerUpdateSchema.parse(body);

    const rows = await queryRows<ExistingBannerRow>(
      `SELECT id, title, image_url, redirect_url, sort_order, is_active
       FROM einar_hero_banners WHERE id = ? LIMIT 1`,
      [bannerId]
    );
    const curr = rows[0];
    if (!curr) {
      return NextResponse.json({ error: "Hero banner not found." }, { status: 404 });
    }

    await executeSql(
      `UPDATE einar_hero_banners
       SET title = ?, image_url = ?, redirect_url = ?, sort_order = ?, is_active = ?
       WHERE id = ?`,
      [
        data.title !== undefined ? data.title : curr.title,
        data.imageUrl !== undefined ? data.imageUrl : curr.image_url,
        data.redirectUrl !== undefined ? data.redirectUrl : curr.redirect_url,
        data.sortOrder !== undefined ? data.sortOrder : Number(curr.sort_order),
        data.isActive !== undefined
          ? data.isActive
            ? 1
            : 0
          : Number(curr.is_active),
        bannerId,
      ]
    );

    revalidateStorefrontInventory();
    const banners = await listHeroBanners();
    return NextResponse.json({ ok: true, banners });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    await ensureDatabaseReady();
    const { id } = await ctx.params;
    const bannerId = Number(id);
    if (!Number.isInteger(bannerId) || bannerId <= 0) {
      return NextResponse.json({ error: "Invalid banner ID." }, { status: 400 });
    }

    const res = await executeSql(
      `DELETE FROM einar_hero_banners WHERE id = ?`,
      [bannerId]
    );
    if (res.affectedRows === 0) {
      return NextResponse.json({ error: "Hero banner not found." }, { status: 404 });
    }

    revalidateStorefrontInventory();
    const banners = await listHeroBanners();
    return NextResponse.json({ ok: true, banners });
  } catch (err) {
    return handleApiError(err);
  }
}
