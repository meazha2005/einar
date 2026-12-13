import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { ensureDatabaseReady } from "@/lib/bootstrap";
import { executeSql } from "@/lib/db";
import { toCategorySlug } from "@/lib/format";
import { listCategories } from "@/lib/categories";
import { handleApiError } from "@/lib/apiHelpers";
import { revalidateStorefrontInventory } from "@/lib/storeRevalidation";

const CreateCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Category name must be at least 2 characters.")
    .max(60, "Category name must be 60 characters or less."),
});

export async function GET() {
  try {
    await requireAdmin();
    const categories = await listCategories();
    return NextResponse.json({ categories });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    await requireAdmin();
    await ensureDatabaseReady();

    const body = await req.json();
    const data = CreateCategorySchema.parse(body);

    const slug = toCategorySlug(data.name);
    if (slug.length < 2) {
      return NextResponse.json(
        { error: "Category name must include at least 2 letters or numbers." },
        { status: 400 }
      );
    }

    const existingList = await listCategories();
    const existing = existingList.find(
      (c) =>
        c.slug.toLowerCase() === slug ||
        c.name.toLowerCase() === data.name.toLowerCase()
    );
    if (existing) {
      return NextResponse.json({
        ok: true,
        alreadyExists: true,
        category: existing,
        categories: existingList,
      });
    }

    const nextSort =
      existingList.length > 0
        ? Math.max(...existingList.map((c) => c.sortOrder)) + 1
        : 1;

    await executeSql(
      `INSERT INTO einar_categories (slug, name, sort_order) VALUES (?, ?, ?)`,
      [slug, data.name, nextSort]
    );

    revalidateStorefrontInventory();
    const categories = await listCategories();
    const created =
      categories.find((c) => c.slug === slug) ?? categories[categories.length - 1];

    return NextResponse.json(
      { ok: true, category: created, categories },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
