import { NextResponse } from "next/server";
import { connection } from "next/server";
import { listProducts } from "@/lib/products";
import { listCategories } from "@/lib/categories";
import { formatCategoryDisplayName } from "@/lib/format";
import { handleApiError } from "@/lib/apiHelpers";

export async function GET(req: Request) {
  try {
    await connection();
    const url = new URL(req.url);
    const sp = url.searchParams;

    const [products, allActive, dbCategories] = await Promise.all([
      listProducts({
        category: sp.get("category") || undefined,
        collection: sp.get("collection") || undefined,
        colour: sp.get("colour") || undefined,
        size: sp.get("size") || undefined,
        search: sp.get("search") || undefined,
        sort: sp.get("sort") || undefined,
        featuredOnly: sp.get("featured") === "1",
      }),
      listProducts(),
      listCategories(),
    ]);

    const labelMap: Record<string, string> = {};
    for (const c of dbCategories) {
      labelMap[c.slug.toLowerCase()] = c.name;
    }

    const activeSlugSet = new Set(allActive.map((p) => p.category));
    const orderedSlugs: string[] = [];
    for (const c of dbCategories) {
      if (activeSlugSet.has(c.slug) && !orderedSlugs.includes(c.slug)) {
        orderedSlugs.push(c.slug);
      }
    }
    for (const slug of activeSlugSet) {
      if (!orderedSlugs.includes(slug)) {
        orderedSlugs.push(slug);
      }
    }

    const categories = orderedSlugs;
    const categoryOptions = orderedSlugs.map((slug) => ({
      slug,
      name: formatCategoryDisplayName(slug, labelMap),
    }));
    const collections = Array.from(
      new Set(allActive.map((p) => p.collectionName))
    );
    const colours = Array.from(new Set(allActive.map((p) => p.colourName)));
    const sizes = ["S", "M", "L", "XL", "XXL"];

    return NextResponse.json({
      products,
      filters: { categories, categoryOptions, collections, colours, sizes },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
