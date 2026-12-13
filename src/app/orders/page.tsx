"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowRight, CreditCard, FileText, Loader2, Package } from "lucide-react";
import { useStore } from "@/components/StoreProvider";
import { formatIndianDateTime, formatInr } from "@/lib/format";
import { openSecurePaymentModal } from "@/lib/paymentClient";

interface OrderRecord {
  id: number;
  orderNumber: string;
  invoiceNumber: string;
  orderSource?: "online" | "direct";
  totalInr: number;
  onlinePaidInr?: number;
  cashPaidInr?: number;
  balanceDueInr?: number;
  paymentMethod?: string;
  paymentStatus: string;
  orderStatus: string;
  createdAt: string;
  items: {
    id: number;
    productName: string;
    productImage: string;
    sizeCode: string;
    quantity: number;
    lineTotalInr: number;
  }[];
}

export default function OrdersPage() {
  const router = useRouter();
  const { user, authLoading, refreshAuthAndData, getSessionId } = useStore();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [retryingOrderId, setRetryingOrderId] = useState<number | null>(null);
  const [payError, setPayError] = useState("");

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login?redirect=/orders");
      return;
    }
    if (user) {
      let active = true;
      fetch("/api/orders", { cache: "no-store" })
        .then(async (r) => {
          const d = await r.json().catch(() => null);
          if (!r.ok) throw new Error(d?.error || "Could not load orders.");
          return d;
        })
        .then((d) => {
          if (active) setOrders(d?.orders || []);
        })
        .catch((e) => {
          if (active) setLoadError(e instanceof Error ? e.message : "Connection error.");
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }
  }, [authLoading, user, router]);

  const handleRetryPayment = async (orderId: number) => {
    setPayError("");
    setRetryingOrderId(orderId);
    try {
      const res = await fetch("/api/checkout/retry-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPayError(data?.error || "Unable to restart payment.");
        setRetryingOrderId(null);
        return;
      }

      if (data.alreadyPaid) {
        await refreshAuthAndData();
        router.refresh();
        router.push(`/orders/${orderId}?paid=1`);
        return;
      }

      await openSecurePaymentModal({
        keyId: data.keyId,
        amountPaise: data.amountPaise,
        currency: data.currency,
        orderId: data.orderId,
        orderNumber: data.orderNumber,
        gatewayOrderId: data.razorpayOrderId,
        prefill: data.prefill,
        sessionId: getSessionId(),
        onSuccess: async () => {
          await refreshAuthAndData();
          router.refresh();
          setRetryingOrderId(null);
          router.push(`/orders/${orderId}?paid=1`);
        },
        onError: (msg) => {
          setPayError(msg);
          setRetryingOrderId(null);
        },
        onCancel: () => {
          setRetryingOrderId(null);
        },
      });
    } catch {
      setPayError("Network error while opening payment. Please try again.");
      setRetryingOrderId(null);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-40 animate-pulse rounded-3xl bg-[#eceef1]"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-[#dfe2e7] pb-6">
        <span className="font-mono text-[11px] font-medium tracking-[0.2em] text-[#5e6470] uppercase">
          Billing & Tracking
        </span>
        <h1 className="mt-1 font-display text-3xl font-bold text-[#0b0c0e]">
          ORDER HISTORY
        </h1>
      </div>

      {payError && (
        <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {payError}
        </div>
      )}

      {loadError ? (
        <div className="mt-8 rounded-3xl border border-red-200 bg-white p-8 text-center">
          <p className="font-display text-lg font-bold text-[#0b0c0e]">
            Could not load orders
          </p>
          <p className="mt-1 text-sm text-[#5e6470]">{loadError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 min-h-[42px] rounded-full bg-[#0d0e11] px-6 text-xs font-semibold text-white uppercase"
          >
            Retry
          </button>
        </div>
      ) : orders.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-dashed border-[#cfd3db] bg-white p-12 text-center">
          <Package className="mx-auto h-10 w-10 text-[#888f9c]" />
          <h2 className="mt-4 font-display text-xl font-bold text-[#0b0c0e]">
            No orders placed yet
          </h2>
          <p className="mt-2 text-sm text-[#5e6470]">
            Once you place an order, your live tracking status and order invoice
            will appear here.
          </p>
          <Link
            href="/shop"
            className="mt-6 inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#0d0e11] px-7 text-xs font-semibold tracking-wider text-white uppercase"
          >
            <span>Shop T-Shirts</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-5">
          {orders.map((order) => {
            const isPendingPayment =
              order.paymentStatus === "pending" &&
              order.orderSource !== "direct";
            const shownStatus = isPendingPayment
              ? "pending"
              : order.orderStatus;
            const isRetrying = retryingOrderId === order.id;

            return (
              <div
                key={order.id}
                className="rounded-3xl border border-[#dfe2e7] bg-white p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eceef1] pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-mono text-xs font-bold text-[#0b0c0e]">
                        {order.orderNumber}
                      </p>
                      {order.orderSource === "direct" && (
                        <span className="rounded-full bg-[#ff4d00] px-2 py-0.5 font-mono text-[9px] font-bold text-white uppercase">
                          Direct Billing
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 font-mono text-[11px] text-[#5e6470]">
                      {formatIndianDateTime(order.createdAt)} IST • Invoice{" "}
                      {order.invoiceNumber}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-3 py-1 font-mono text-[10px] font-semibold uppercase ${
                        order.paymentStatus === "paid"
                          ? "bg-emerald-50 text-emerald-800"
                          : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      Payment: {order.paymentStatus}
                    </span>
                    <span
                      className={`rounded-full px-3 py-1 font-mono text-[10px] font-semibold uppercase ${
                        isPendingPayment
                          ? "bg-amber-100 text-amber-900"
                          : "bg-[#0d0e11] text-white"
                      }`}
                    >
                      {shownStatus}
                    </span>
                  </div>
                </div>

                <div className="mt-4 space-y-3">
                  {order.items.map((item) => (
                    <div key={item.id} className="flex items-center gap-3">
                      <div className="relative h-14 w-12 shrink-0 overflow-hidden rounded-lg bg-[#f1f2f5]">
                        <Image
                          src={item.productImage}
                          alt={item.productName}
                          fill
                          sizes="48px"
                          className="object-cover"
                        />
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-semibold text-[#0b0c0e]">
                          {item.productName}
                        </p>
                        <p className="font-mono text-[11px] text-[#5e6470]">
                          Size {item.sizeCode} × {item.quantity}
                        </p>
                      </div>
                      <span className="font-mono text-sm font-bold text-[#0b0c0e]">
                        {formatInr(item.lineTotalInr)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#eceef1] pt-4">
                  <div>
                    <span className="text-xs text-[#5e6470]">Total Amount: </span>
                    <span className="font-display text-lg font-bold text-[#0b0c0e]">
                      {formatInr(order.totalInr)}
                    </span>
                    {typeof order.balanceDueInr === "number" &&
                      order.balanceDueInr > 0 &&
                      order.paymentStatus === "partial" && (
                        <span className="ml-2 font-mono text-xs font-semibold text-amber-700">
                          (Balance Due: {formatInr(order.balanceDueInr)})
                        </span>
                      )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {isPendingPayment && (
                      <button
                        type="button"
                        disabled={isRetrying}
                        onClick={() => handleRetryPayment(order.id)}
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#0d0e11] px-5 text-xs font-semibold text-white hover:bg-[#262930] disabled:opacity-55"
                      >
                        {isRetrying ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CreditCard className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {isRetrying ? "Opening Payment..." : "Try Payment Again"}
                        </span>
                      </button>
                    )}

                    <Link
                      href={`/orders/${order.id}`}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#0b0c0e] px-4 text-xs font-semibold text-[#0b0c0e] hover:bg-[#0d0e11] hover:text-white"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      <span>
                        {isPendingPayment ? "View Order" : "View Order & Invoice"}
                      </span>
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
