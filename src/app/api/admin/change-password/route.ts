import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import type { RowDataPacket } from "mysql2";
import {
  computePasswordFingerprint,
  requireAdmin,
  setSessionCookie,
} from "@/lib/auth";
import { ensureDatabaseReady } from "@/lib/bootstrap";
import { executeSql, queryRows } from "@/lib/db";
import { enforceRateLimit } from "@/lib/rateLimit";
import { handleApiError } from "@/lib/apiHelpers";

const AdminPasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, "Please enter your current password."),
    newPassword: z
      .string()
      .min(6, "New password must be at least 6 characters.")
      .max(100),
    confirmPassword: z.string().min(1, "Please confirm your new password."),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: "New password and confirmation do not match.",
    path: ["confirmPassword"],
  })
  .refine((v) => v.newPassword !== v.currentPassword, {
    message: "New password must be different from your current password.",
    path: ["newPassword"],
  });

export async function POST(req: Request) {
  try {
    await ensureDatabaseReady();
    const admin = await requireAdmin();
    const limited = enforceRateLimit({
      key: `admin-pw:${admin.id}`,
      maxRequests: 8,
      windowMs: 15 * 60 * 1000,
      message: "Too many password change attempts. Please wait a few minutes.",
    });
    if (limited) return limited;

    const body = await req.json();
    const data = AdminPasswordSchema.parse(body);

    const rows = await queryRows<RowDataPacket>(
      `SELECT password_hash FROM einar_users WHERE id = ? AND role = 'admin' LIMIT 1`,
      [admin.id]
    );

    const currentHash = String(rows[0]?.password_hash || "");
    if (!currentHash) {
      return NextResponse.json(
        { error: "Admin account record not found." },
        { status: 404 }
      );
    }

    const matches = await bcrypt.compare(data.currentPassword, currentHash);
    if (!matches) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 400 }
      );
    }

    const nextHash = await bcrypt.hash(data.newPassword, 12);
    await executeSql(
      `UPDATE einar_users SET password_hash = ? WHERE id = ? AND role = 'admin'`,
      [nextHash, admin.id]
    );

    await setSessionCookie({
      userId: admin.id,
      email: admin.email,
      name: admin.name,
      role: "admin",
      pwdVer: computePasswordFingerprint(nextHash),
    });

    return NextResponse.json({
      ok: true,
      message: "Admin password updated successfully.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
