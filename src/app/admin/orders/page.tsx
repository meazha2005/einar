"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  FileText,
  IndianRupee,
  Mail,
  MessageCircle,
  Plus,
  Search,
} from "lucide-react";
import {
  buildOrderWhatsAppMessage,
  formatIndianDateTime,
  formatIndianWhatsAppPhone,
  formatInr,
  formatOrderPaymentBreakdown,
} from "@/lib/format";
import { useStore } from "@/components/StoreProvider";

interface AdminOrder {
  id: number;
  orderNumber: string;
  invoiceNumber: string;
  orderSource: "online" | "direct";
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: {
    recipientName?: string;
    phone?: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    pincode: string;
  };
  subtotalInr: number;
  shippingInr: number;
  totalInr: number;
  onlinePaidInr: number;
  cashPaidInr: number;
  balanceDueInr: number;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  razorpayPaymentId: string | null;
  notes?: string | null;
  createdAt: string;
  items: {
    id: number;
    skuCode: string;
    productName: string;
    sizeCode: string;
    colourName: string;
    unitPriceInr: number;
    quantity: number;
    lineTotalInr: number;
  }[];
}

interface OrderSummaryCounts {
  allCount: number;
  onlineCount: number;
  directCount: number;
}

const ORDER_STATUSES = [
  "placed",
  "confirmed",
  "packed",
  "shipped",
  "delivered",
  "cancelled",
];

function AdminOrdersContent() {
  const { user, authLoading } = useStore();
  const searchParams = useSearchParams();
  const initialSource = searchParams.get("source");
  const normalizedInitialSource: "all" | "online" | "direct" =
    initialSource === "online" || initialSource === "direct"
      ? initialSource
      : "all";

  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [summary, setSummary] = useState<OrderSummaryCounts>({
    allCount: 0,
    onlineCount: 0,
    directCount: 0,
  });
  const [sourceFilter, setSourceFilter] = useState<"all" | "online" | "direct">(
    normalizedInitialSource
  );
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");

  // Inline balance settlement state for partially paid direct bills
  const [settlingOrderId, setSettlingOrderId] = useState<number | null>(null);
  const [settleOnline, setSettleOnline] = useState("0");
  const [settleCash, setSettleCash] = useState("0");
  const [settleRef, setSettleRef] = useState("");
  const [settlingSave, setSettlingSave] = useState(false);

  const loadOrders = useCallback(async () => {
    if (authLoading || user?.role !== "admin") return;
    setLoading(true);
    const params = new URLSearchParams();
    if (sourceFilter !== "all") params.set("source", sourceFilter);
    if (statusFilter !== "all") params.set("status", statusFilter);
    if (search.trim()) params.set("search", search.trim());

    const res = await fetch(`/api/admin/orders?${params.toString()}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      setOrders(data.orders || []);
      if (data.summary) {
        setSummary(data.summary);
      }
    }
    setLoading(false);
  }, [authLoading, user, sourceFilter, statusFilter, search]);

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

  const openSettleDrawer = (order: AdminOrder) => {
    setSettlingOrderId(order.id);
    setSettleOnline("0");
    setSettleCash(String(order.balanceDueInr));
    setSettleRef("");
  };

  const handleRecordPayment = async (order: AdminOrder) => {
    const addOnlineInr = Math.max(0, Number.parseInt(settleOnline, 10) || 0);
    const addCashInr = Math.max(0, Number.parseInt(settleCash, 10) || 0);
    if (addOnlineInr + addCashInr <= 0) {
      setNotice("Enter an Online or Cash amount greater than ₹0.");
      return;
    }

    setSettlingSave(true);
    setNotice("");
    try {
      const res = await fetch("/api/admin/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: order.id,
          addOnlineInr,
          addCashInr,
          paymentReference: settleRef.trim() || undefined,
        }),
      });
      const d = await res.json().catch(() => null);
      if (!res.ok) {
        setNotice(d?.error || "Could not record balance payment.");
        return;
      }

      setOrders((prev) =>
        prev.map((o) =>
          o.id === order.id
            ? {
                ...o,
                paymentStatus: d.paymentStatus,
                paymentMethod: d.paymentMethod,
                onlinePaidInr: d.onlinePaidInr,
                cashPaidInr: d.cashPaidInr,
                balanceDueInr: d.balanceDueInr,
                razorpayPaymentId:
                  settleRef.trim() || o.razorpayPaymentId,
              }
            : o
        )
      );
      setSettlingOrderId(null);
      setNotice(
        d.balanceDueInr === 0
          ? `Order ${order.orderNumber} is now fully paid.`
          : `Recorded ${formatInr(addOnlineInr + addCashInr)} for ${order.orderNumber}. Remaining balance: ${formatInr(d.balanceDueInr)}.`
      );
    } finally {
      setSettlingSave(false);
    }
  };

  const handleSendEmail = async (orderId: number, email: string) => {
    const res = await fetch(`/api/orders/${orderId}/invoice`, {
      method: "POST",
    });
    const d = await res.json().catch(() => null);
    if (res.ok) {
      setNotice(`Order invoice emailed to ${email}.`);
    } else {
      setNotice(d?.error || "Could not send invoice email.");
    }
  };

  const handleSendWhatsApp = (order: AdminOrder) => {
    const phoneDigits = formatIndianWhatsAppPhone(
      order.shippingAddress.phone || order.customerPhone
    );
    if (!phoneDigits || phoneDigits.length < 10) {
      setNotice(`No valid phone number found for ${order.customerName}.`);
      return;
    }

    const message = buildOrderWhatsAppMessage({
      orderNumber: order.orderNumber,
      invoiceNumber: order.invoiceNumber,
      orderSource: order.orderSource,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      address: order.shippingAddress,
      subtotalInr: order.subtotalInr,
      shippingInr: order.shippingInr,
      totalInr: order.totalInr,
      paymentMethod: order.paymentMethod,
      onlinePaidInr: order.onlinePaidInr,
      cashPaidInr: order.cashPaidInr,
      paymentStatus: order.paymentStatus,
      orderStatus: order.orderStatus,
      razorpayPaymentId: order.razorpayPaymentId,
      createdAt: order.createdAt,
      items: order.items,
    });

    const url = `https://wa.me/${phoneDigits}?text=${encodeURIComponent(message)}`;
    const popup = window.open(url, "_blank", "noopener,noreferrer");
    if (!popup) {
      window.location.href = url;
    }
    setNotice(
      `Opened WhatsApp invoice message for ${order.customerName} (+${phoneDigits}).`
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="font-mono text-[11px] font-medium tracking-[0.2em] text-[#5e6470] uppercase">
            Online Storefront & Direct Billing
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#0b0c0e] sm:text-3xl">
            ORDERS ({orders.length})
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5e6470]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Order #, name, phone, email..."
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

          <Link
            href="/admin/direct-billing"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#ff4d00] px-4 text-xs font-semibold text-white hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Direct Billing</span>
          </Link>
        </div>
      </div>

      {/* Split Switcher: All vs Online Orders vs Direct Billing */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "all" as const, label: `All Orders (${summary.allCount})` },
          {
            id: "online" as const,
            label: `Online Orders (${summary.onlineCount})`,
          },
          {
            id: "direct" as const,
            label: `Direct Billing (${summary.directCount})`,
          },
        ].map((tab) => {
          const active = sourceFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSourceFilter(tab.id)}
              className={`min-h-[40px] rounded-full border px-4 font-mono text-xs font-semibold transition-colors ${
                active
                  ? tab.id === "direct"
                    ? "border-[#ff4d00] bg-[#ff4d00] text-white"
                    : "border-[#0d0e11] bg-[#0d0e11] text-white"
                  : "border-[#d6d9e0] bg-white text-[#454a54] hover:border-[#0b0c0e]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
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
          {sourceFilter === "direct"
            ? "No direct billing orders found yet. Use the Direct Billing button above to create one."
            : sourceFilter === "online"
              ? "No online storefront orders match your current filter."
              : "No matching orders found."}
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const isDirect = order.orderSource === "direct";
            const paymentInfo = formatOrderPaymentBreakdown({
              paymentMethod: order.paymentMethod,
              paymentStatus: order.paymentStatus,
              totalInr: order.totalInr,
              onlinePaidInr: order.onlinePaidInr,
              cashPaidInr: order.cashPaidInr,
            });
            const addressParts = [
              order.shippingAddress.line1?.trim(),
              order.shippingAddress.city?.trim(),
              order.shippingAddress.state?.trim(),
            ].filter(Boolean);
            const addressSummary =
              addressParts.join(", ") +
              (order.shippingAddress.pincode?.trim()
                ? ` — ${order.shippingAddress.pincode.trim()}`
                : "");

            return (
              <div
                key={order.id}
                className={`rounded-3xl border p-5 ${
                  isDirect
                    ? "border-[#ffd2bf] border-l-4 border-l-[#ff4d00] bg-[#fffcfb]"
                    : "border-[#dfe2e7] bg-white"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#eceef1] pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                          isDirect
                            ? "bg-[#ff4d00] text-white"
                            : "bg-[#0d0e11] text-white"
                        }`}
                      >
                        {isDirect ? "Direct Billing" : "Online Order"}
                      </span>
                      <span className="font-mono text-sm font-bold text-[#0b0c0e]">
                        {order.orderNumber}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                          order.paymentStatus === "paid"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        {order.paymentStatus} • {paymentInfo.methodLabel}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-[#5e6470]">
                      {order.customerName} (
                      {order.customerEmail ? `${order.customerEmail} • ` : ""}
                      {order.customerPhone})
                    </p>
                    {addressSummary && (
                      <p className="mt-0.5 text-xs text-[#5e6470]">
                        {addressSummary}
                      </p>
                    )}
                    {order.notes && (
                      <p className="mt-0.5 font-mono text-[11px] text-[#5e6470]">
                        Note: {order.notes}
                      </p>
                    )}
                  </div>

                  <div className="text-left sm:text-right">
                    <p className="font-display text-xl font-bold text-[#0b0c0e]">
                      {formatInr(order.totalInr)}
                    </p>
                    {paymentInfo.splitLabel && (
                      <p className="font-mono text-[11px] font-semibold text-[#262930]">
                        {paymentInfo.splitLabel}
                      </p>
                    )}
                    <p className="font-mono text-[10px] text-[#5e6470]">
                      {formatIndianDateTime(order.createdAt)} IST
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

                {/* Inline Partial Balance Settlement Drawer */}
                {settlingOrderId === order.id &&
                  paymentInfo.balanceDueInr > 0 && (
                    <div className="mt-4 rounded-2xl border border-amber-300 bg-amber-50/70 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-mono text-xs font-bold text-amber-950 uppercase">
                          Collect Remaining Balance:{" "}
                          {formatInr(paymentInfo.balanceDueInr)}
                        </p>
                        <button
                          type="button"
                          onClick={() => setSettlingOrderId(null)}
                          className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase hover:text-[#0b0c0e]"
                        >
                          Cancel
                        </button>
                      </div>
                      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                        <div>
                          <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                            Add Online (₹)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={paymentInfo.balanceDueInr}
                            value={settleOnline}
                            onChange={(e) => setSettleOnline(e.target.value)}
                            className="mt-1 min-h-[36px] w-full rounded-xl border border-[#d6d9e0] bg-white px-3 font-mono text-xs font-bold"
                          />
                        </div>
                        <div>
                          <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                            Add Cash (₹)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={paymentInfo.balanceDueInr}
                            value={settleCash}
                            onChange={(e) => setSettleCash(e.target.value)}
                            className="mt-1 min-h-[36px] w-full rounded-xl border border-[#d6d9e0] bg-white px-3 font-mono text-xs font-bold"
                          />
                        </div>
                        <div>
                          <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                            Payment Ref (Optional)
                          </label>
                          <input
                            type="text"
                            value={settleRef}
                            onChange={(e) => setSettleRef(e.target.value)}
                            placeholder="UPI / Txn ID"
                            className="mt-1 min-h-[36px] w-full rounded-xl border border-[#d6d9e0] bg-white px-3 font-mono text-xs"
                          />
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={settlingSave}
                          onClick={() => handleRecordPayment(order)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#0d0e11] px-4 text-xs font-semibold text-white disabled:opacity-50"
                        >
                          <IndianRupee className="h-3.5 w-3.5" />
                          <span>
                            {settlingSave ? "Saving..." : "Record Payment"}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}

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
                    {paymentInfo.balanceDueInr > 0 &&
                      settlingOrderId !== order.id && (
                        <button
                          type="button"
                          onClick={() => openSettleDrawer(order)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-amber-400 bg-amber-50 px-3.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                        >
                          <IndianRupee className="h-3.5 w-3.5" />
                          <span>
                            Settle Balance ({formatInr(paymentInfo.balanceDueInr)})
                          </span>
                        </button>
                      )}
                    <button
                      type="button"
                      onClick={() => handleSendWhatsApp(order)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#d6d9e0] px-3.5 text-xs font-medium text-[#0b0c0e] hover:border-[#0b0c0e]"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>WhatsApp Invoice</span>
                    </button>
                    <button
                      type="button"
                      disabled={!order.customerEmail?.trim()}
                      title={
                        order.customerEmail?.trim()
                          ? `Send invoice to ${order.customerEmail}`
                          : "No email address provided"
                      }
                      onClick={() =>
                        handleSendEmail(order.id, order.customerEmail)
                      }
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#d6d9e0] px-3.5 text-xs font-medium hover:border-[#0b0c0e] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      <span>
                        {order.customerEmail?.trim()
                          ? "Email Invoice"
                          : "No Email"}
                      </span>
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
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function AdminOrdersPage() {
  return (
    <Suspense
      fallback={<div className="h-64 animate-pulse rounded-3xl bg-[#eceef1]" />}
    >
      <AdminOrdersContent />
    </Suspense>
  );
}
