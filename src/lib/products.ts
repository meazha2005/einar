import type { RowDataPacket } from "mysql2";
import { ensureDatabaseReady } from "./bootstrap";
import { queryRows } from "./db";

export interface InventoryItem {
  id: number;
  productId: number;
  sizeCode: string;
  colourName: string;
  stockQty: number;
  lowStockThreshold: number;
}

export interface ProductRecord {
  id: number;
  slug: string;
  skuCode: string;
  name: string;
  subtitle: string;
  description: string;
  category: string;
  collectionName: string;
  fitType: string;
  gsm: number;
  colourName: string;
  swatchHex: string;
  priceInr: number;
  compareAtInr: number | null;
  badge: string | null;
  primaryImage: string;
  gallery: string[];
  highlights: string[];
  sizes: string[];
  isFeatured: boolean;
  isActive: boolean;
  totalStock: number;
  inventory: InventoryItem[];
  createdAt: string;
}

interface RawProductRow extends RowDataPacket {
  id: number;
  slug: string;
  sku_code: string;
  name: string;
  subtitle: string;
  description: string;
  category: string;
  collection_name: string;
  fit_type: string;
  gsm: number;
  colour_name: string;
  swatch_hex: string;
  price_inr: number;
  compare_at_inr: number | null;
  badge: string | null;
  primary_image: string;
  gallery_json: unknown;
  highlights_json: unknown;
  sizes_json: unknown;
  is_featured: number;
  is_active: number;
  created_at: Date;
}

interface RawInventoryRow extends RowDataPacket {
  id: number;
  product_id: number;
  size_code: string;
  colour_name: string;
  stock_qty: number;
  low_stock_threshold: number;
}

function parseJsonArray(val: unknown): string[] {
  if (Array.isArray(val)) return val.map(String);
  if (typeof val === "string") {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export async function listProducts(options?: {
  includeInactive?: boolean;
  featuredOnly?: boolean;
  category?: string;
  collection?: string;
  colour?: string;
  size?: string;
  search?: string;
  sort?: string;
}): Promise<ProductRecord[]> {
  await ensureDatabaseReady();

  const where: string[] = [];
  const params: unknown[] = [];

  if (!options?.includeInactive) {
    where.push("p.is_active = 1");
  }
  if (options?.featuredOnly) {
    where.push("p.is_featured = 1");
  }
  if (options?.category && options.category !== "all") {
    where.push("p.category = ?");
    params.push(options.category);
  }
  if (options?.collection && options.collection !== "all") {
    where.push("p.collection_name = ?");
    params.push(options.collection);
  }
  if (options?.colour && options.colour !== "all") {
    where.push("p.colour_name = ?");
    params.push(options.colour);
  }
  if (options?.search && options.search.trim()) {
    const like = `%${options.search.trim()}%`;
    where.push(
      "(p.name LIKE ? OR p.subtitle LIKE ? OR p.description LIKE ? OR p.colour_name LIKE ? OR p.sku_code LIKE ?)"
    );
    params.push(like, like, like, like, like);
  }

  let orderBy = "p.is_featured DESC, p.id ASC";
  if (options?.sort === "price_asc") orderBy = "p.price_inr ASC";
  if (options?.sort === "price_desc") orderBy = "p.price_inr DESC";
  if (options?.sort === "newest") orderBy = "p.created_at DESC";

  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const productRows = await queryRows<RawProductRow>(
    `SELECT p.* FROM einar_products p ${whereSql} ORDER BY ${orderBy}`,
    params
  );

  if (productRows.length === 0) return [];

  const productIds = productRows.map((r) => r.id);
  const placeholders = productIds.map(() => "?").join(",");
  const invRows = await queryRows<RawInventoryRow>(
    `SELECT id, product_id, size_code, colour_name, stock_qty, low_stock_threshold
     FROM einar_product_inventory
     WHERE product_id IN (${placeholders})`,
    productIds
  );

  const invMap = new Map<number, InventoryItem[]>();
  for (const inv of invRows) {
    const pid = Number(inv.product_id);
    const list = invMap.get(pid) ?? [];
    list.push({
      id: Number(inv.id),
      productId: pid,
      sizeCode: inv.size_code,
      colourName: inv.colour_name,
      stockQty: Number(inv.stock_qty),
      lowStockThreshold: Number(inv.low_stock_threshold),
    });
    invMap.set(pid, list);
  }

  let mapped: ProductRecord[] = productRows.map((r) => {
    const pid = Number(r.id);
    const inventory = invMap.get(pid) ?? [];
    const totalStock = inventory.reduce(
      (sum, item) => sum + Math.max(0, item.stockQty),
      0
    );
    return {
      id: pid,
      slug: r.slug,
      skuCode: r.sku_code,
      name: r.name,
      subtitle: r.subtitle,
      description: r.description,
      category: r.category,
      collectionName: r.collection_name,
      fitType: r.fit_type,
      gsm: Number(r.gsm),
      colourName: r.colour_name,
      swatchHex: r.swatch_hex,
      priceInr: Number(r.price_inr),
      compareAtInr: r.compare_at_inr ? Number(r.compare_at_inr) : null,
      badge: r.badge,
      primaryImage: r.primary_image,
      gallery: parseJsonArray(r.gallery_json),
      highlights: parseJsonArray(r.highlights_json),
      sizes: parseJsonArray(r.sizes_json),
      isFeatured: Boolean(r.is_featured),
      isActive: Boolean(r.is_active),
      totalStock,
      inventory,
      createdAt: new Date(r.created_at).toISOString(),
    };
  });

  if (options?.size && options.size !== "all") {
    mapped = mapped.filter((p) =>
      p.inventory.some(
        (inv) => inv.sizeCode === options.size && inv.stockQty > 0
      )
    );
  }

  return mapped;
}

export async function getProductBySlug(
  slug: string
): Promise<ProductRecord | null> {
  await ensureDatabaseReady();
  const rows = await queryRows<RawProductRow>(
    `SELECT * FROM einar_products WHERE slug = ? AND is_active = 1 LIMIT 1`,
    [slug]
  );
  if (rows.length === 0) return null;
  const r = rows[0];
  const pid = Number(r.id);
  const invRows = await queryRows<RawInventoryRow>(
    `SELECT id, product_id, size_code, colour_name, stock_qty, low_stock_threshold
     FROM einar_product_inventory WHERE product_id = ?`,
    [pid]
  );

  const inventory: InventoryItem[] = invRows.map((inv) => ({
    id: Number(inv.id),
    productId: pid,
    sizeCode: inv.size_code,
    colourName: inv.colour_name,
    stockQty: Number(inv.stock_qty),
    lowStockThreshold: Number(inv.low_stock_threshold),
  }));

  return {
    id: pid,
    slug: r.slug,
    skuCode: r.sku_code,
    name: r.name,
    subtitle: r.subtitle,
    description: r.description,
    category: r.category,
    collectionName: r.collection_name,
    fitType: r.fit_type,
    gsm: Number(r.gsm),
    colourName: r.colour_name,
    swatchHex: r.swatch_hex,
    priceInr: Number(r.price_inr),
    compareAtInr: r.compare_at_inr ? Number(r.compare_at_inr) : null,
    badge: r.badge,
    primaryImage: r.primary_image,
    gallery: parseJsonArray(r.gallery_json),
    highlights: parseJsonArray(r.highlights_json),
    sizes: parseJsonArray(r.sizes_json),
    isFeatured: Boolean(r.is_featured),
    isActive: Boolean(r.is_active),
    totalStock: inventory.reduce((s, i) => s + Math.max(0, i.stockQty), 0),
    inventory,
    createdAt: new Date(r.created_at).toISOString(),
  };
}
