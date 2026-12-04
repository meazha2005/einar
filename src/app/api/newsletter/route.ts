import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureDatabaseReady } from "@/lib/bootstrap";
import { executeSql } from "@/lib/db";
import { enforceRateLimit, getClientIp } from "@/lib/rateLimit";
import { handleApiError } from "@/lib/apiHelpers";

const NewsletterSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.").max(190),
});

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const limited = enforceRateLimit({
      key: `newsletter:ip:${ip}`,
      maxRequests: 10,
      windowMs: 10 * 60 * 1000,
    });
    if (limited) return limited;

    await ensureDatabaseReady();
    const body = await req.json();
    const { email } = NewsletterSchema.parse(body);

    await executeSql(
      `INSERT IGNORE INTO einar_newsletter_subscribers (email) VALUES (?)`,
      [email.toLowerCase()]
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
