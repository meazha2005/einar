import type { RowDataPacket } from "mysql2";
import { ensureDatabaseReady } from "./bootstrap";
import { queryRows } from "./db";

export interface HeroBannerRecord {
  id: number;
  title: string;
  imageUrl: string;
  redirectUrl: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface RawHeroBannerRow extends RowDataPacket {
  id: number;
  title: string;
  image_url: string;
  redirect_url: string;
  sort_order: number;
  is_active: number;
  created_at: Date;
  updated_at: Date;
}

function mapHeroBannerRow(r: RawHeroBannerRow): HeroBannerRecord {
  return {
    id: Number(r.id),
    title: r.title || "",
    imageUrl: r.image_url || "",
    redirectUrl: r.redirect_url || "/shop",
    sortOrder: Number(r.sort_order ?? 1),
    isActive: Boolean(r.is_active),
    createdAt: new Date(r.created_at).toISOString(),
    updatedAt: new Date(r.updated_at).toISOString(),
  };
}

export async function listHeroBanners(options?: {
  activeOnly?: boolean;
}): Promise<HeroBannerRecord[]> {
  await ensureDatabaseReady();
  const whereSql = options?.activeOnly ? "WHERE is_active = 1" : "";
  const rows = await queryRows<RawHeroBannerRow>(
    `SELECT id, title, image_url, redirect_url, sort_order, is_active, created_at, updated_at
     FROM einar_hero_banners
     ${whereSql}
     ORDER BY sort_order ASC, id ASC`
  );
  return rows.map(mapHeroBannerRow);
}
