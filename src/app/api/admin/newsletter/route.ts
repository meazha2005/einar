import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import { requireAdmin } from "@/lib/auth";
import { ensureDatabaseReady } from "@/lib/bootstrap";
import { executeSql, queryRows } from "@/lib/db";
import { handleApiError } from "@/lib/apiHelpers";

interface RawSubscriberRow extends RowDataPacket {
  id: number;
  email: string;
  created_at: Date;
}

export async function GET(req: Request) {
  try {
    await requireAdmin();
    await ensureDatabaseReady();

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search")?.trim().toLowerCase() || "";

    const where = search ? "WHERE LOWER(email) LIKE ?" : "";
    const params = search ? [`%${search}%`] : [];

    const rows = await queryRows<RawSubscriberRow>(
      `SELECT id, email, created_at
       FROM einar_newsletter_subscribers
       ${where}
       ORDER BY created_at DESC, id DESC`,
      params
    );

    const subscribers = rows.map((r) => ({
      id: Number(r.id),
      email: r.email,
      createdAt: new Date(r.created_at).toISOString(),
    }));

    return NextResponse.json({ subscribers, total: subscribers.length });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    await requireAdmin();
    await ensureDatabaseReady();

    const { searchParams } = new URL(req.url);
    const id = Number(searchParams.get("id"));
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { error: "Invalid subscriber ID." },
        { status: 400 }
      );
    }

    await executeSql(
      `DELETE FROM einar_newsletter_subscribers WHERE id = ?`,
      [id]
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
