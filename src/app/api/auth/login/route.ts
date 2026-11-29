import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import type { RowDataPacket } from "mysql2";
import { ensureDatabaseReady } from "@/lib/bootstrap";
import { queryRows } from "@/lib/db";
import { setSessionCookie } from "@/lib/auth";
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
    const body = await req.json();
    const data = LoginSchema.parse(body);
    const emailLower = data.email.toLowerCase();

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
