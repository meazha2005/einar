import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureDatabaseReady } from "@/lib/bootstrap";
import { executeSql } from "@/lib/db";
import { enforceRateLimit, getClientIp } from "@/lib/rateLimit";
import { handleApiError } from "@/lib/apiHelpers";

const ContactSubmitSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(120),
  email: z.string().trim().email("Please enter a valid email address.").max(190),
  phone: z
    .string()
    .trim()
    .min(7, "Please enter a valid phone number.")
    .max(25)
    .regex(/^[0-9+\-\s()]{7,25}$/, "Please enter a valid phone number."),
  message: z
    .string()
    .trim()
    .min(3, "Please enter your message.")
    .max(3000, "Message must be 3000 characters or fewer."),
});

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const limited = enforceRateLimit({
      key: `contact:ip:${ip}`,
      maxRequests: 6,
      windowMs: 10 * 60 * 1000,
      message: "Too many messages sent. Please wait a few minutes before sending another.",
    });
    if (limited) return limited;

    await ensureDatabaseReady();
    const body = await req.json();
    const data = ContactSubmitSchema.parse(body);

    const res = await executeSql(
      `INSERT INTO einar_contact_messages (name, email, phone, message)
       VALUES (?, ?, ?, ?)`,
      [data.name, data.email.toLowerCase(), data.phone, data.message]
    );

    return NextResponse.json({ ok: true, id: Number(res.insertId) }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
