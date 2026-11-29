import { NextResponse } from "next/server";
import { connection } from "next/server";
import { listProducts } from "@/lib/products";
import { handleApiError } from "@/lib/apiHelpers";

export async function GET(req: Request) {
  try {
    await connection();
    const url = new URL(req.url);
    const sp = url.searchParams;

    const products = await listProducts({
      category: sp.get("category") || undefined,
      collection: sp.get("collection") || undefined,
      colour: sp.get("colour") || undefined,
      size: sp.get("size") || undefined,
      search: sp.get("search") || undefined,
      sort: sp.get("sort") || undefined,
      featuredOnly: sp.get("featured") === "1",
    });

    const allActive = await listProducts();
    const categories = Array.from(new Set(allActive.map((p) => p.category)));
    const collections = Array.from(
      new Set(allActive.map((p) => p.collectionName))
    );
    const colours = Array.from(new Set(allActive.map((p) => p.colourName)));
    const sizes = ["S", "M", "L", "XL", "XXL"];

    return NextResponse.json({
      products,
      filters: { categories, collections, colours, sizes },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
