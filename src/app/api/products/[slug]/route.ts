import { NextResponse, connection } from "next/server";
import { getProductBySlug, listProducts } from "@/lib/products";
import { handleApiError } from "@/lib/apiHelpers";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ slug: string }> }
) {
  try {
    await connection();
    const { slug } = await ctx.params;
    const product = await getProductBySlug(slug);
    if (!product) {
      return NextResponse.json(
        { error: "Product not found." },
        { status: 404 }
      );
    }

    const all = await listProducts();
    const related = all.filter((p) => p.id !== product.id).slice(0, 3);
    return NextResponse.json({ product, related });
  } catch (err) {
    return handleApiError(err);
  }
}
