import { NextResponse } from "next/server";
import { z } from "zod";
import type { RowDataPacket } from "mysql2";
import { requireAdmin } from "@/lib/auth";
import { ensureDatabaseReady } from "@/lib/bootstrap";
import { executeSql, queryRows } from "@/lib/db";
import { getCategoryLabelMap } from "@/lib/categories";
import { formatCategoryDisplayName } from "@/lib/format";
import { handleApiError } from "@/lib/apiHelpers";
import { revalidateStorefrontInventory } from "@/lib/storeRevalidation";

const InventoryUpdateSchema = z.object({
  inventoryId: z.number().int().positive(),
  stockQty: z.number().int().min(0).max(50000),
  lowStockThreshold: z.number().int().min(0).max(500).optional(),
});

interface InventoryJoinRow extends RowDataPacket {
  id: number;
  product_id: number;
  size_code: string;
  colour_name: string;
  stock_qty: number;
  low_stock_threshold: number;
  updated_at: Date;
  sku_code: string;
  product_name: string;
  category: string;
  fit_type: string;
  price_inr: number;
  primary_image: string;
  is_active: number;
}

async function fetchInventoryList() {
  const [rows, categoryLabels] = await Promise.all([
    queryRows<InventoryJoinRow>(
      `SELECT inv.*, p.sku_code, p.name AS product_name, p.category, p.fit_type, p.price_inr, p.primary_image, p.is_active
       FROM einar_product_inventory inv
       JOIN einar_products p ON p.id = inv.product_id
       ORDER BY inv.stock_qty ASC, p.id ASC, FIELD(inv.size_code, 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL')`
    ),
    getCategoryLabelMap(),
  ]);

  return rows.map((r) => ({
    id: Number(r.id),
    productId: Number(r.product_id),
    skuCode: r.sku_code,
    productName: r.product_name,
    category: r.category,
    categoryName: formatCategoryDisplayName(r.category, categoryLabels),
    fitType: r.fit_type,
    priceInr: Number(r.price_inr),
    primaryImage: r.primary_image,
    isActive: Boolean(r.is_active),
    sizeCode: r.size_code,
    colourName: r.colour_name,
    stockQty: Number(r.stock_qty),
    lowStockThreshold: Number(r.low_stock_threshold),
    updatedAt: new Date(r.updated_at).toISOString(),
  }));
}

export async function GET() {
  try {
    await requireAdmin();
    await ensureDatabaseReady();
    revalidateStorefrontInventory();
    const items = await fetchInventoryList();
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    await ensureDatabaseReady();
    await requireAdmin();
    const body = await req.json();
    const data = InventoryUpdateSchema.parse(body);

    if (data.lowStockThreshold !== undefined) {
      await executeSql(
        `UPDATE einar_product_inventory SET stock_qty = ?, low_stock_threshold = ? WHERE id = ?`,
        [data.stockQty, data.lowStockThreshold, data.inventoryId]
      );
    } else {
      await executeSql(
        `UPDATE einar_product_inventory SET stock_qty = ? WHERE id = ?`,
        [data.stockQty, data.inventoryId]
      );
    }

    revalidateStorefrontInventory();
    const items = await fetchInventoryList();
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}
