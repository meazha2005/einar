"use client";

import React, { useEffect, useState } from "react";
import { formatInr } from "@/lib/format";
import { useStore } from "@/components/StoreProvider";

interface CustomerRow {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: "customer" | "admin";
  isActive: boolean;
  createdAt: string;
  orderCount: number;
  paidSpendInr: number;
  addressCount: number;
  wishlistCount: number;
  lastOrderAt: string | null;
}

export default function AdminCustomersPage() {
  const { user, authLoading } = useStore();
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (authLoading || user?.role !== "admin") return;
    let active = true;
    fetch("/api/admin/customers", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) setCustomers(data.customers || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, user]);

  const toggleActive = async (c: CustomerRow) => {
    setErr("");
    const res = await fetch("/api/admin/customers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: c.id, isActive: !c.isActive }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || "Update failed.");
      return;
    }
    setCustomers((prev) =>
      prev.map((row) =>
        row.id === c.id ? { ...row, isActive: !c.isActive } : row
      )
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="font-mono text-[11px] font-medium tracking-[0.2em] text-[#5e6470] uppercase">
          Customer Directory
        </span>
        <h1 className="mt-1 font-display text-2xl font-bold text-[#0b0c0e] sm:text-3xl">
          REGISTERED USERS ({customers.length})
        </h1>
      </div>

      {err && (
        <p className="rounded-xl bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
          {err}
        </p>
      )}

      {loading ? (
        <div className="h-64 animate-pulse rounded-3xl bg-[#eceef1]" />
      ) : (
        <div className="overflow-hidden rounded-3xl border border-[#dfe2e7] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#dfe2e7] bg-[#f6f7f9] font-mono text-[10px] uppercase text-[#5e6470]">
                  <th className="px-4 py-3.5">Customer</th>
                  <th className="px-4 py-3.5">Role</th>
                  <th className="px-4 py-3.5 text-center">Orders</th>
                  <th className="px-4 py-3.5 text-center">Wishlist</th>
                  <th className="px-4 py-3.5 text-right">Total Spent</th>
                  <th className="px-4 py-3.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eceef1]">
                {customers.map((c) => (
                  <tr key={c.id} className="hover:bg-[#fafafa]">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-[#0b0c0e]">{c.name}</p>
                      <p className="font-mono text-[11px] text-[#5e6470]">
                        {c.email} {c.phone ? `• ${c.phone}` : ""}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                          c.role === "admin"
                            ? "bg-[#0d0e11] text-white"
                            : "bg-[#f2f3f5] text-[#262930]"
                        }`}
                      >
                        {c.role}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-center font-mono">
                      {c.orderCount}
                    </td>
                    <td className="px-4 py-3.5 text-center font-mono">
                      {c.wishlistCount}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-bold">
                      {formatInr(c.paidSpendInr)}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => toggleActive(c)}
                        className={`rounded-full px-3 py-1 font-mono text-[10px] font-semibold uppercase ${
                          c.isActive
                            ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            : "bg-red-50 text-red-700 hover:bg-red-100"
                        }`}
                      >
                        {c.isActive ? "Active" : "Disabled"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
