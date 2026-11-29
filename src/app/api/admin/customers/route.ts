import { NextResponse } from "next/server";
import { z } from "zod";
import type { RowDataPacket } from "mysql2";
import { requireAdmin } from "@/lib/auth";
import { ensureDatabaseReady } from "@/lib/bootstrap";
import { executeSql, queryRows } from "@/lib/db";
import { handleApiError } from "@/lib/apiHelpers";

const UpdateCustomerSchema = z.object({
  userId: z.number().int().positive(),
  isActive: z.boolean(),
});

interface CustomerAggRow extends RowDataPacket {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: "customer" | "admin";
  is_active: number;
  created_at: Date;
  order_count: number;
  paid_spend_inr: number;
  address_count: number;
  wishlist_count: number;
  last_order_at: Date | null;
}

export async function GET() {
  try {
    await requireAdmin();
    await ensureDatabaseReady();

    const rows = await queryRows<CustomerAggRow>(
      `SELECT u.id, u.name, u.email, u.phone, u.role, u.is_active, u.created_at,
              COUNT(DISTINCT o.id) AS order_count,
              COALESCE(SUM(CASE WHEN o.payment_status = 'paid' THEN o.total_inr ELSE 0 END), 0) AS paid_spend_inr,
              COUNT(DISTINCT a.id) AS address_count,
              COUNT(DISTINCT w.id) AS wishlist_count,
              MAX(o.created_at) AS last_order_at
       FROM einar_users u
       LEFT JOIN einar_orders o ON o.user_id = u.id AND o.payment_status = 'paid'
       LEFT JOIN einar_addresses a ON a.user_id = u.id
       LEFT JOIN einar_wishlist_items w ON w.user_id = u.id
       GROUP BY u.id
       ORDER BY u.created_at DESC`
    );

    return NextResponse.json({
      customers: rows.map((r) => ({
        id: Number(r.id),
        name: r.name,
        email: r.email,
        phone: r.phone,
        role: r.role,
        isActive: Boolean(r.is_active),
        createdAt: new Date(r.created_at).toISOString(),
        orderCount: Number(r.order_count),
        paidSpendInr: Number(r.paid_spend_inr),
        addressCount: Number(r.address_count),
        wishlistCount: Number(r.wishlist_count),
        lastOrderAt: r.last_order_at
          ? new Date(r.last_order_at).toISOString()
          : null,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    await ensureDatabaseReady();
    const admin = await requireAdmin();
    const body = await req.json();
    const data = UpdateCustomerSchema.parse(body);

    if (data.userId === admin.id && !data.isActive) {
      return NextResponse.json(
        { error: "You cannot deactivate your own active admin account." },
        { status: 400 }
      );
    }

    await executeSql(`UPDATE einar_users SET is_active = ? WHERE id = ?`, [
      data.isActive ? 1 : 0,
      data.userId,
    ]);

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
