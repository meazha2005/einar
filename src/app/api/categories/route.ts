import { NextResponse } from "next/server";
import { connection } from "next/server";
import { listActiveStoreCategories } from "@/lib/categories";
import { handleApiError } from "@/lib/apiHelpers";

export async function GET() {
  try {
    await connection();
    const categories = await listActiveStoreCategories();
    return NextResponse.json({ categories });
  } catch (err) {
    return handleApiError(err);
  }
}
