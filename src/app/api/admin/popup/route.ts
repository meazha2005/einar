import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { ensureDatabaseReady } from "@/lib/bootstrap";
import { executeSql } from "@/lib/db";
import { getHomePopupConfig, isSafeHttpOrPathUrl } from "@/lib/popup";
import { handleApiError } from "@/lib/apiHelpers";

const PopupUpdateSchema = z
  .object({
    isActive: z.boolean(),
    title: z.string().trim().max(180).default(""),
    imageUrl: z.string().trim().max(500).default(""),
    redirectUrl: z.string().trim().max(500).default("/shop"),
  })
  .superRefine((val, ctx) => {
    if (val.isActive && !val.imageUrl) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["imageUrl"],
        message: "Please upload or provide a banner image before turning the popup on.",
      });
    }
    if (val.imageUrl && !isSafeHttpOrPathUrl(val.imageUrl)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["imageUrl"],
        message: "Image URL must start with https://, http://, or /.",
      });
    }
    const target = val.redirectUrl || "/shop";
    if (!isSafeHttpOrPathUrl(target)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["redirectUrl"],
        message: "Redirect link must start with /, #, https://, or http://.",
      });
    }
  });

export async function GET() {
  try {
    await requireAdmin();
    const popup = await getHomePopupConfig();
    return NextResponse.json({ popup });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: Request) {
  try {
    await requireAdmin();
    await ensureDatabaseReady();

    const body = await req.json();
    const data = PopupUpdateSchema.parse(body);
    const redirectUrl = data.redirectUrl || "/shop";

    await executeSql(
      `INSERT INTO einar_home_popup (id, is_active, title, image_url, redirect_url)
       VALUES (1, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         is_active = VALUES(is_active),
         title = VALUES(title),
         image_url = VALUES(image_url),
         redirect_url = VALUES(redirect_url)`,
      [data.isActive ? 1 : 0, data.title, data.imageUrl, redirectUrl]
    );

    const popup = await getHomePopupConfig();
    return NextResponse.json({ ok: true, popup });
  } catch (err) {
    return handleApiError(err);
  }
}
