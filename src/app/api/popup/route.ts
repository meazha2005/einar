import { NextResponse } from "next/server";
import { getHomePopupConfig } from "@/lib/popup";
import { handleApiError } from "@/lib/apiHelpers";

export async function GET() {
  try {
    const popup = await getHomePopupConfig();
    if (!popup.isActive || !popup.imageUrl) {
      return NextResponse.json({ popup: null });
    }
    return NextResponse.json({ popup });
  } catch (err) {
    return handleApiError(err);
  }
}
