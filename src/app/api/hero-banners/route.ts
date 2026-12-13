import { NextResponse } from "next/server";
import { connection } from "next/server";
import { listHeroBanners } from "@/lib/heroBanners";
import { handleApiError } from "@/lib/apiHelpers";

export async function GET() {
  try {
    await connection();
    const banners = await listHeroBanners({ activeOnly: true });
    return NextResponse.json({ banners });
  } catch (err) {
    return handleApiError(err);
  }
}
