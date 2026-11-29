import type { RowDataPacket } from "mysql2";
import { ensureDatabaseReady } from "./bootstrap";
import { queryRows } from "./db";

export interface HomePopupConfig {
  id: number;
  isActive: boolean;
  title: string;
  imageUrl: string;
  redirectUrl: string;
  updatedAt: string;
}

interface RawPopupRow extends RowDataPacket {
  id: number;
  is_active: number;
  title: string;
  image_url: string;
  redirect_url: string;
  updated_at: Date;
}

export function isSafeHttpOrPathUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("//")) return false;
  if (trimmed.startsWith("/") || trimmed.startsWith("#")) return true;
  return /^https?:\/\/.+/i.test(trimmed);
}

export async function getHomePopupConfig(): Promise<HomePopupConfig> {
  await ensureDatabaseReady();
  const rows = await queryRows<RawPopupRow>(
    `SELECT id, is_active, title, image_url, redirect_url, updated_at
     FROM einar_home_popup
     WHERE id = 1
     LIMIT 1`
  );

  const row = rows[0];
  if (!row) {
    return {
      id: 1,
      isActive: false,
      title: "",
      imageUrl: "",
      redirectUrl: "/shop",
      updatedAt: new Date(0).toISOString(),
    };
  }

  return {
    id: Number(row.id),
    isActive: Boolean(row.is_active),
    title: row.title || "",
    imageUrl: row.image_url || "",
    redirectUrl: row.redirect_url || "/shop",
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}
