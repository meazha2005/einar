import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import type { RowDataPacket } from "mysql2";
import { requireUser, setSessionCookie } from "@/lib/auth";
import { ensureDatabaseReady } from "@/lib/bootstrap";
import { executeSql, queryRows } from "@/lib/db";
import { handleApiError } from "@/lib/apiHelpers";

const UpdateProfileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(120),
  phone: z
    .string()
    .trim()
    .max(25)
    .optional()
    .transform((v) => v || null),
  currentPassword: z.string().optional(),
  newPassword: z.string().optional(),
});

export async function GET() {
  try {
    const user = await requireUser();
    return NextResponse.json({ user });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    await ensureDatabaseReady();
    const user = await requireUser();
    const body = await req.json();
    const data = UpdateProfileSchema.parse(body);

    if (data.newPassword) {
      if (data.newPassword.length < 6) {
        return NextResponse.json(
          { error: "New password must be at least 6 characters." },
          { status: 400 }
        );
      }
      if (!data.currentPassword) {
        return NextResponse.json(
          { error: "Please enter your current password to set a new one." },
          { status: 400 }
        );
      }
      const rows = await queryRows<RowDataPacket>(
        `SELECT password_hash FROM einar_users WHERE id = ? LIMIT 1`,
        [user.id]
      );
      const ok = await bcrypt.compare(
        data.currentPassword,
        String(rows[0]?.password_hash || "")
      );
      if (!ok) {
        return NextResponse.json(
          { error: "Current password is incorrect." },
          { status: 400 }
        );
      }
      const nextHash = await bcrypt.hash(data.newPassword, 10);
      await executeSql(
        `UPDATE einar_users SET name = ?, phone = ?, password_hash = ? WHERE id = ?`,
        [data.name, data.phone, nextHash, user.id]
      );
    } else {
      await executeSql(
        `UPDATE einar_users SET name = ?, phone = ? WHERE id = ?`,
        [data.name, data.phone, user.id]
      );
    }

    await setSessionCookie({
      userId: user.id,
      email: user.email,
      name: data.name,
      role: user.role,
    });

    return NextResponse.json({
      user: {
        ...user,
        name: data.name,
        phone: data.phone,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
