import { NextResponse } from "next/server";
import { z } from "zod";
import type { RowDataPacket } from "mysql2";
import { requireUser } from "@/lib/auth";
import { ensureDatabaseReady } from "@/lib/bootstrap";
import { executeSql, queryRows } from "@/lib/db";
import { listProducts } from "@/lib/products";
import { handleApiError } from "@/lib/apiHelpers";

const WishlistSchema = z.object({
  productId: z.number().int().positive(),
  action: z.enum(["add", "remove", "toggle"]).default("toggle"),
});

async function fetchUserWishlist(userId: number) {
  const rows = await queryRows<RowDataPacket>(
    `SELECT product_id FROM einar_wishlist_items WHERE user_id = ? ORDER BY created_at DESC`,
    [userId]
  );
  const ids = rows.map((r) => Number(r.product_id));
  if (ids.length === 0) return { productIds: [], products: [] };
  const allProducts = await listProducts();
  const byId = new Map(allProducts.map((p) => [p.id, p]));
  const products = ids
    .map((id) => byId.get(id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));
  return { productIds: ids, products };
}

export async function GET() {
  try {
    const user = await requireUser();
    await ensureDatabaseReady();
    const data = await fetchUserWishlist(user.id);
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    await ensureDatabaseReady();
    const user = await requireUser();
    const body = await req.json();
    const { productId, action } = WishlistSchema.parse(body);

    const existing = await queryRows<RowDataPacket>(
      `SELECT id FROM einar_wishlist_items WHERE user_id = ? AND product_id = ? LIMIT 1`,
      [user.id, productId]
    );

    const exists = existing.length > 0;
    if (action === "remove" || (action === "toggle" && exists)) {
      await executeSql(
        `DELETE FROM einar_wishlist_items WHERE user_id = ? AND product_id = ?`,
        [user.id, productId]
      );
    } else if (!exists && (action === "add" || action === "toggle")) {
      await executeSql(
        `INSERT IGNORE INTO einar_wishlist_items (user_id, product_id) VALUES (?, ?)`,
        [user.id, productId]
      );
    }

    const data = await fetchUserWishlist(user.id);
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}
