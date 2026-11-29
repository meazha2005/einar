"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FileText, Mail, Search } from "lucide-react";
import { formatInr } from "@/lib/format";
import { useStore } from "@/components/StoreProvider";

interface AdminOrder {
  id: number;
  orderNumber: string;
  invoiceNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: {
    line1: string;
    city: string;
    state: string;
    pincode: string;
  };
  totalInr: number;
  paymentStatus: string;
  orderStatus: string;
  razorpayPaymentId: string | null;
  createdAt: string;
  items: {
    id: number;
    productName: string;
    sizeCode: string;
    quantity: number;
  }[];
}

const ORDER_STATUSES = [
  "placed",
  "confirmed",
  "packed",
  "shipped",
  "delivered",
  "cancelled",
];

export default function AdminOrdersPage() {
  const { user, authLoading } = useStore();
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");

  const loadOrders = useCallback(async () => {
    if (authLoading || user?.role !== "admin") return;
    setLoading(true);
    const params = new URLSearchParams();
    if (statusFilter !== "all") params.set("status", statusFilter);
    if (search.trim()) params.set("search", search.trim());

    const res = await fetch(`/api/admin/orders?${params.toString()}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      setOrders(data.orders || []);
    }
    setLoading(false);
  }, [authLoading, user, statusFilter, search]);

  useEffect(() => {
    if (authLoading || user?.role !== "admin") return;
    const t = window.setTimeout(loadOrders, 200);
    return () => window.clearTimeout(t);
  }, [authLoading, user, loadOrders]);

  const handleStatusChange = async (orderId: number, orderStatus: string) => {
    setNotice("");
    const res = await fetch("/api/admin/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, orderStatus }),
    });
    const d = await res.json().catch(() => null);
    if (res.ok) {
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, orderStatus } : o))
      );
      setNotice(
        orderStatus === "confirmed"
          ? `Order confirmed and inventory updated.`
          : `Order status updated to "${orderStatus}".`
      );
    } else {
      setNotice(d?.error || "Could not update order status.");
    }
  };

  const handleSendEmail = async (orderId: number, email: string) => {
    const res = await fetch(`/api/orders/${orderId}/invoice`, {
      method: "POST",
    });
    if (res.ok) {
      setNotice(`Order invoice emailed to ${email}.`);
    } else {
      setNotice("Could not send invoice email.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="font-mono text-[11px] font-medium tracking-[0.2em] text-[#5e6470] uppercase">
            Paid Orders & Fulfillment
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#0b0c0e] sm:text-3xl">
            ORDERS ({orders.length})
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5e6470]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Order #, name, email..."
              className="min-h-[40px] rounded-full border border-[#d6d9e0] bg-white pr-4 pl-9 text-xs"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="min-h-[40px] rounded-full border border-[#d6d9e0] bg-white px-4 text-xs font-medium"
          >
            <option value="all">All Statuses</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.toUpperCase()}
              </option>
            ))}
          </select>
        </div>
      </div>

      {notice && (
        <div className="rounded-2xl border border-[#dfe2e7] bg-white px-4 py-3 font-mono text-xs text-[#0b0c0e]">
          {notice}
        </div>
      )}

      {loading ? (
        <div className="h-64 animate-pulse rounded-3xl bg-[#eceef1]" />
      ) : orders.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#cfd3db] bg-white p-10 text-center text-sm text-[#5e6470]">
          No matching orders found.
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div
              key={order.id}
              className="rounded-3xl border border-[#dfe2e7] bg-white p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#eceef1] pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-[#0b0c0e]">
                      {order.orderNumber}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                        order.paymentStatus === "paid"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {order.paymentStatus}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#5e6470]">
                    {order.customerName} ({order.customerEmail} •{" "}
                    {order.customerPhone})
                  </p>
                  <p className="mt-0.5 text-xs text-[#5e6470]">
                    {order.shippingAddress.line1}, {order.shippingAddress.city},{" "}
                    {order.shippingAddress.state} —{" "}
                    {order.shippingAddress.pincode}
                  </p>
                </div>

                <div className="text-left sm:text-right">
                  <p className="font-display text-xl font-bold text-[#0b0c0e]">
                    {formatInr(order.totalInr)}
                  </p>
                  <p className="font-mono text-[10px] text-[#5e6470]">
                    {new Date(order.createdAt).toLocaleString("en-IN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </p>
                  {order.razorpayPaymentId && (
                    <p className="font-mono text-[10px] text-[#5e6470]">
                      Ref: {order.razorpayPaymentId}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {order.items.map((it) => (
                  <span
                    key={it.id}
                    className="rounded-lg bg-[#f6f7f9] px-3 py-1.5 font-mono text-[11px]"
                  >
                    {it.productName} ({it.sizeCode}) × {it.quantity}
                  </span>
                ))}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#eceef1] pt-3">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                    Order Status:
                  </span>
                  <select
                    value={order.orderStatus}
                    onChange={(e) =>
                      handleStatusChange(order.id, e.target.value)
                    }
                    className="min-h-[36px] rounded-xl border border-[#d6d9e0] bg-[#f6f7f9] px-3 font-mono text-xs font-semibold uppercase"
                  >
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleSendEmail(order.id, order.customerEmail)
                    }
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#d6d9e0] px-3.5 text-xs font-medium hover:border-[#0b0c0e]"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>Email Invoice</span>
                  </button>
                  <Link
                    href={`/orders/${order.id}`}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#0d0e11] px-3.5 text-xs font-medium text-white"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>View Invoice</span>
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
