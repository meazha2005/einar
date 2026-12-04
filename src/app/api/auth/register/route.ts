import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import type { RowDataPacket } from "mysql2";
import { ensureDatabaseReady } from "@/lib/bootstrap";
import { executeSql, queryRows } from "@/lib/db";
import { computePasswordFingerprint, setSessionCookie } from "@/lib/auth";
import { enforceRateLimit, getClientIp } from "@/lib/rateLimit";
import { handleApiError } from "@/lib/apiHelpers";

const RegisterSchema = z.object({
  name: z.string().trim().min(2, "Please enter your full name.").max(120),
  email: z.string().trim().email("Please enter a valid email address.").max(190),
  phone: z
    .string()
    .trim()
    .max(25)
    .optional()
    .transform((v) => v || null),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters.")
    .max(100),
});

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const limited = enforceRateLimit({
      key: `register:ip:${ip}`,
      maxRequests: 8,
      windowMs: 15 * 60 * 1000,
      message: "Too many registration attempts. Please try again later.",
    });
    if (limited) return limited;

    await ensureDatabaseReady();
    const body = await req.json();
    const data = RegisterSchema.parse(body);
    const emailLower = data.email.toLowerCase();

    const existing = await queryRows<RowDataPacket>(
      "SELECT id FROM einar_users WHERE email = ? LIMIT 1",
      [emailLower]
    );
    if (existing.length > 0) {
      return NextResponse.json(
        { error: "An account with this email already exists. Please sign in." },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const result = await executeSql(
      `INSERT INTO einar_users (name, email, phone, password_hash, role, is_active)
       VALUES (?, ?, ?, ?, 'customer', 1)`,
      [data.name, emailLower, data.phone, passwordHash]
    );

    const userId = Number(result.insertId);
    await setSessionCookie({
      userId,
      email: emailLower,
      name: data.name,
      role: "customer",
      pwdVer: computePasswordFingerprint(passwordHash),
    });

    return NextResponse.json(
      {
        user: {
          id: userId,
          name: data.name,
          email: emailLower,
          phone: data.phone,
          role: "customer",
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
