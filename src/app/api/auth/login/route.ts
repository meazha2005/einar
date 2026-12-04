import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import type { RowDataPacket } from "mysql2";
import { ensureDatabaseReady } from "@/lib/bootstrap";
import { queryRows } from "@/lib/db";
import { computePasswordFingerprint, setSessionCookie } from "@/lib/auth";
import { enforceRateLimit, getClientIp } from "@/lib/rateLimit";
import { handleApiError } from "@/lib/apiHelpers";

const LoginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(1, "Please enter your password."),
});

interface LoginUserRow extends RowDataPacket {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  password_hash: string;
  role: "customer" | "admin";
  is_active: number;
}

export async function POST(req: Request) {
  try {
    await ensureDatabaseReady();
    const ip = getClientIp(req);
    const ipLimited = enforceRateLimit({
      key: `login:ip:${ip}`,
      maxRequests: 25,
      windowMs: 10 * 60 * 1000,
      message: "Too many sign-in attempts. Please wait a few minutes and try again.",
    });
    if (ipLimited) return ipLimited;

    const body = await req.json();
    const data = LoginSchema.parse(body);
    const emailLower = data.email.toLowerCase();

    const acctLimited = enforceRateLimit({
      key: `login:acct:${ip}:${emailLower}`,
      maxRequests: 10,
      windowMs: 10 * 60 * 1000,
      message: "Too many sign-in attempts for this account. Please wait a few minutes.",
    });
    if (acctLimited) return acctLimited;

    const rows = await queryRows<LoginUserRow>(
      `SELECT id, name, email, phone, password_hash, role, is_active
       FROM einar_users WHERE email = ? LIMIT 1`,
      [emailLower]
    );

    const user = rows[0];
    if (!user) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    if (!user.is_active) {
      return NextResponse.json(
        { error: "Your account is currently disabled. Please contact support." },
        { status: 403 }
      );
    }

    const valid = await bcrypt.compare(data.password, user.password_hash);
    if (!valid) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    await setSessionCookie({
      userId: Number(user.id),
      email: user.email,
      name: user.name,
      role: user.role,
      pwdVer: computePasswordFingerprint(user.password_hash),
    });

    return NextResponse.json({
      user: {
        id: Number(user.id),
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
