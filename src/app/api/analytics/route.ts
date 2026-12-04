import { after, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { ensureDatabaseReady } from "@/lib/bootstrap";
import { executeSql } from "@/lib/db";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";
import { enforceRateLimit, getClientIp } from "@/lib/rateLimit";
import { handleApiError } from "@/lib/apiHelpers";

const AnalyticsSchema = z.object({
  eventType: z.enum([
    "page_view",
    "product_view",
    "product_click",
    "add_to_cart",
    "wishlist_add",
    "checkout_start",
    "purchase",
    "search",
  ]),
  pagePath: z.string().trim().min(1).max(190),
  productId: z.number().int().positive().nullable().optional(),
  sessionId: z.string().trim().min(4).max(64),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const limited = enforceRateLimit({
      key: `analytics:ip:${ip}`,
      maxRequests: 120,
      windowMs: 60 * 1000,
    });
    if (limited) return limited;

    const body = await req.json();
    const data = AnalyticsSchema.parse(body);

    const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
    const session = token ? await verifySessionToken(token) : null;
    const userId = session?.userId ?? null;
    const rawMeta = data.metadata ? JSON.stringify(data.metadata) : null;
    const metadataJson =
      rawMeta && rawMeta.length <= 2048 ? rawMeta : null;

    after(async () => {
      try {
        await ensureDatabaseReady();
        await executeSql(
          `INSERT INTO einar_analytics_events
             (event_type, page_path, product_id, user_id, session_id, metadata_json)
           SELECT ?, ?,
             (SELECT id FROM einar_products WHERE id = ? LIMIT 1),
             (SELECT id FROM einar_users WHERE id = ? AND is_active = 1 LIMIT 1),
             ?, ?`,
          [
            data.eventType,
            data.pagePath,
            data.productId ?? null,
            userId,
            data.sessionId,
            metadataJson,
          ]
        );
      } catch (err) {
        console.error("[Analytics background write error]", err);
      }
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
