import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { ensureDatabaseReady } from "@/lib/bootstrap";
import { executeSql, queryRows } from "@/lib/db";
import { handleApiError } from "@/lib/apiHelpers";

interface RawContactRow extends RowDataPacket {
  id: number;
  name: string;
  email: string;
  phone: string;
  message: string;
  status: "new" | "read" | "replied";
  created_at: Date;
}

const VALID_STATUSES = new Set(["new", "read", "replied"]);

const StatusUpdateSchema = z.object({
  id: z.number().int().positive(),
  status: z.enum(["new", "read", "replied"]),
});

export async function GET(req: Request) {
  try {
    await requireAdmin();
    await ensureDatabaseReady();

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status")?.trim() || "all";
    const search = searchParams.get("search")?.trim().toLowerCase() || "";

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (status !== "all" && VALID_STATUSES.has(status)) {
      conditions.push("status = ?");
      params.push(status);
    }

    if (search) {
      const like = `%${search}%`;
      conditions.push(
        "(LOWER(name) LIKE ? OR LOWER(email) LIKE ? OR LOWER(phone) LIKE ? OR LOWER(message) LIKE ?)"
      );
      params.push(like, like, like, like);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const rows = await queryRows<RawContactRow>(
      `SELECT id, name, email, phone, message, status, created_at
       FROM einar_contact_messages
       ${whereClause}
       ORDER BY created_at DESC, id DESC`,
      params
    );

    const messages = rows.map((r) => ({
      id: Number(r.id),
      name: r.name,
      email: r.email,
      phone: r.phone,
      message: r.message,
      status: r.status,
      createdAt: new Date(r.created_at).toISOString(),
    }));

    return NextResponse.json({ messages, total: messages.length });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    await requireAdmin();
    await ensureDatabaseReady();

    const body = await req.json();
    const data = StatusUpdateSchema.parse(body);

    await executeSql(
      `UPDATE einar_contact_messages SET status = ? WHERE id = ?`,
      [data.status, data.id]
    );

    return NextResponse.json({ ok: true });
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
        { error: "Invalid message ID." },
        { status: 400 }
      );
    }

    await executeSql(`DELETE FROM einar_contact_messages WHERE id = ?`, [id]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
