import { NextResponse } from "next/server";
import { z } from "zod";
import type { RowDataPacket } from "mysql2";
import { requireUser } from "@/lib/auth";
import { ensureDatabaseReady } from "@/lib/bootstrap";
import { executeSql, queryRows } from "@/lib/db";
import { handleApiError } from "@/lib/apiHelpers";

const AddressSchema = z.object({
  id: z.number().int().positive().optional(),
  label: z.string().trim().min(1).max(40).default("Home"),
  recipientName: z
    .string()
    .trim()
    .min(2, "Recipient name is required.")
    .max(120),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{8,20}$/, "Please enter a valid mobile number."),
  line1: z.string().trim().min(4, "Address line 1 is required.").max(255),
  line2: z.string().trim().max(255).optional().default(""),
  city: z.string().trim().min(2, "City is required.").max(100),
  state: z.string().trim().min(2, "State is required.").max(100),
  pincode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Please enter a valid 6-digit Indian PIN code."),
  isDefault: z.boolean().default(false),
});

interface AddressRow extends RowDataPacket {
  id: number;
  user_id: number;
  label: string;
  recipient_name: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  pincode: string;
  is_default: number;
}

async function listAddresses(userId: number) {
  const rows = await queryRows<AddressRow>(
    `SELECT * FROM einar_addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC`,
    [userId]
  );
  return rows.map((r) => ({
    id: Number(r.id),
    label: r.label,
    recipientName: r.recipient_name,
    phone: r.phone,
    line1: r.line1,
    line2: r.line2,
    city: r.city,
    state: r.state,
    pincode: r.pincode,
    isDefault: Boolean(r.is_default),
  }));
}

export async function GET() {
  try {
    const user = await requireUser();
    await ensureDatabaseReady();
    const addresses = await listAddresses(user.id);
    return NextResponse.json({ addresses });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    await ensureDatabaseReady();
    const user = await requireUser();
    const body = await req.json();
    const data = AddressSchema.parse(body);

    const existing = await listAddresses(user.id);
    const makeDefault = data.isDefault || existing.length === 0;

    if (makeDefault) {
      await executeSql(
        `UPDATE einar_addresses SET is_default = 0 WHERE user_id = ?`,
        [user.id]
      );
    }

    await executeSql(
      `INSERT INTO einar_addresses (user_id, label, recipient_name, phone, line1, line2, city, state, pincode, is_default)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        user.id,
        data.label,
        data.recipientName,
        data.phone,
        data.line1,
        data.line2,
        data.city,
        data.state,
        data.pincode,
        makeDefault ? 1 : 0,
      ]
    );

    const addresses = await listAddresses(user.id);
    return NextResponse.json({ addresses }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    await ensureDatabaseReady();
    const user = await requireUser();
    const body = await req.json();
    const data = AddressSchema.extend({
      id: z.number().int().positive(),
    }).parse(body);

    if (data.isDefault) {
      await executeSql(
        `UPDATE einar_addresses SET is_default = 0 WHERE user_id = ?`,
        [user.id]
      );
    }

    await executeSql(
      `UPDATE einar_addresses
       SET label = ?, recipient_name = ?, phone = ?, line1 = ?, line2 = ?, city = ?, state = ?, pincode = ?, is_default = ?
       WHERE id = ? AND user_id = ?`,
      [
        data.label,
        data.recipientName,
        data.phone,
        data.line1,
        data.line2,
        data.city,
        data.state,
        data.pincode,
        data.isDefault ? 1 : 0,
        data.id,
        user.id,
      ]
    );

    const addresses = await listAddresses(user.id);
    return NextResponse.json({ addresses });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    await ensureDatabaseReady();
    const user = await requireUser();
    const url = new URL(req.url);
    const id = Number(url.searchParams.get("id"));
    if (!id) {
      return NextResponse.json(
        { error: "Address ID is required." },
        { status: 400 }
      );
    }

    await executeSql(
      `DELETE FROM einar_addresses WHERE id = ? AND user_id = ?`,
      [id, user.id]
    );

    const addresses = await listAddresses(user.id);
    if (addresses.length > 0 && !addresses.some((a) => a.isDefault)) {
      await executeSql(
        `UPDATE einar_addresses SET is_default = 1 WHERE id = ? AND user_id = ?`,
        [addresses[0].id, user.id]
      );
    }

    const updated = await listAddresses(user.id);
    return NextResponse.json({ addresses: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
