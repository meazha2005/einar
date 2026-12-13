import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import { requireAdmin } from "@/lib/auth";
import { ensureDatabaseReady } from "@/lib/bootstrap";
import { executeSql, queryRows } from "@/lib/db";
import { listCategories } from "@/lib/categories";
import { handleApiError } from "@/lib/apiHelpers";
import { revalidateStorefrontInventory } from "@/lib/storeRevalidation";

interface CategoryRow extends RowDataPacket {
  id: number;
  slug: string;
  name: string;
}

export async function DELETE(
  _req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    await ensureDatabaseReady();

    const { id } = await ctx.params;
    const categoryId = Number(id);
    if (!Number.isInteger(categoryId) || categoryId <= 0) {
      return NextResponse.json(
        { error: "Invalid category ID." },
        { status: 400 }
      );
    }

    const rows = await queryRows<CategoryRow>(
      `SELECT id, slug, name FROM einar_categories WHERE id = ? LIMIT 1`,
      [categoryId]
    );
    const cat = rows[0];
    if (!cat) {
      return NextResponse.json(
        { error: "Category not found." },
        { status: 404 }
      );
    }

    const countRows = await queryRows<RowDataPacket>(
      `SELECT COUNT(*) AS cnt FROM einar_products WHERE category = ?`,
      [cat.slug]
    );
    const usageCount = Number(countRows[0]?.cnt ?? 0);
    if (usageCount > 0) {
      return NextResponse.json(
        {
          error: `Cannot delete "${cat.name}" because ${usageCount} product(s) still use it. Change their category first.`,
        },
        { status: 409 }
      );
    }

    await executeSql(`DELETE FROM einar_categories WHERE id = ?`, [categoryId]);
    revalidateStorefrontInventory();

    const categories = await listCategories();
    return NextResponse.json({ ok: true, categories });
  } catch (err) {
    return handleApiError(err);
  }
}
