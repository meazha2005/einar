import type { RowDataPacket } from "mysql2";
import { ensureDatabaseReady } from "./bootstrap";
import { queryRows } from "./db";
import { formatCategoryDisplayName } from "./format";

export interface ProductCategoryRecord {
  id: number;
  slug: string;
  name: string;
  sortOrder: number;
  productCount: number;
}

interface RawCategoryRow extends RowDataPacket {
  id: number;
  slug: string;
  name: string;
  sort_order: number;
  product_count: number;
}

interface RawOrphanCategoryRow extends RowDataPacket {
  category: string;
  product_count: number;
}

export async function listCategories(): Promise<ProductCategoryRecord[]> {
  await ensureDatabaseReady();

  const rows = await queryRows<RawCategoryRow>(
    `SELECT c.id, c.slug, c.name, c.sort_order,
            COUNT(p.id) AS product_count
     FROM einar_categories c
     LEFT JOIN einar_products p ON p.category = c.slug
     GROUP BY c.id, c.slug, c.name, c.sort_order
     ORDER BY c.sort_order ASC, c.id ASC`
  );

  const list: ProductCategoryRecord[] = rows.map((r) => ({
    id: Number(r.id),
    slug: String(r.slug),
    name: String(r.name),
    sortOrder: Number(r.sort_order ?? 1),
    productCount: Number(r.product_count ?? 0),
  }));

  const seenSlugs = new Set(list.map((c) => c.slug.toLowerCase()));
  const orphanRows = await queryRows<RawOrphanCategoryRow>(
    `SELECT category, COUNT(*) AS product_count
     FROM einar_products
     WHERE category IS NOT NULL AND category <> ''
     GROUP BY category`
  );

  for (const row of orphanRows) {
    const slug = String(row.category || "").trim();
    if (!slug || seenSlugs.has(slug.toLowerCase())) continue;
    seenSlugs.add(slug.toLowerCase());
    list.push({
      id: 0,
      slug,
      name: formatCategoryDisplayName(slug),
      sortOrder: list.length + 1,
      productCount: Number(row.product_count ?? 0),
    });
  }

  return list;
}

export async function getCategoryLabelMap(): Promise<Record<string, string>> {
  const categories = await listCategories();
  const map: Record<string, string> = {};
  for (const cat of categories) {
    map[cat.slug.toLowerCase()] = cat.name;
  }
  return map;
}
