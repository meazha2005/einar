"use client";

import React, { Suspense, use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Loader2,
  Mail,
  Printer,
} from "lucide-react";
import { useStore } from "@/components/StoreProvider";
import {
  formatIndianDateTime,
  formatInr,
  formatOrderPaymentBreakdown,
} from "@/lib/format";
import { openSecurePaymentModal } from "@/lib/paymentClient";

interface OrderDetail {
  id: number;
  orderNumber: string;
  invoiceNumber: string;
  orderSource?: "online" | "direct";
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: {
    recipientName: string;
    phone: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    pincode: string;
  };
  subtotalInr: number;
  shippingInr: number;
  gstInr: number;
  totalInr: number;
  onlinePaidInr?: number;
  cashPaidInr?: number;
  balanceDueInr?: number;
  paymentMethod?: string;
  paymentStatus: string;
  orderStatus: string;
  razorpayPaymentId: string | null;
  invoiceSentAt: string | null;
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

const TRACK_STEPS = ["confirmed", "packed", "shipped", "delivered"];

export default function OrderInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl px-4 py-12">
          <div className="h-96 animate-pulse rounded-3xl bg-[#eceef1]" />
        </div>
      }
    >
      <OrderInvoiceContent params={params} />
    </Suspense>
  );
}

function OrderInvoiceContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();
  const justPaid = searchParams.get("paid") === "1";

  const { refreshAuthAndData, getSessionId } = useStore();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [sendingMail, setSendingMail] = useState(false);
  const [mailStatus, setMailStatus] = useState("");
  const [retrying, setRetrying] = useState(false);
  const [payError, setPayError] = useState("");

  const fetchOrder = useCallback(async () => {
    const r = await fetch(`/api/orders/${id}`, { cache: "no-store" });
    if (!r.ok) return null;
    const d = await r.json().catch(() => null);
    return (d?.order as OrderDetail) || null;
  }, [id]);

  useEffect(() => {
    let active = true;
    fetchOrder()
      .then((o) => {
        if (active) setOrder(o);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchOrder]);

  const handleRetryPayment = async () => {
    if (!order) return;
    setPayError("");
    setRetrying(true);
    try {
      const res = await fetch("/api/checkout/retry-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: order.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPayError(data?.error || "Could not restart payment.");
        setRetrying(false);
        return;
      }

      if (data.alreadyPaid) {
        await refreshAuthAndData();
        router.refresh();
        const fresh = await fetchOrder();
        if (fresh) setOrder(fresh);
        setRetrying(false);
        router.replace(`/orders/${order.id}?paid=1`);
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
          const fresh = await fetchOrder();
          if (fresh) setOrder(fresh);
          setRetrying(false);
          router.replace(`/orders/${order.id}?paid=1`);
        },
        onError: (msg) => {
          setPayError(msg);
          setRetrying(false);
        },
        onCancel: async () => {
          const fresh = await fetchOrder();
          if (fresh) setOrder(fresh);
          setRetrying(false);
        },
      });
    } catch {
      setPayError("Network error while starting payment. Please try again.");
      setRetrying(false);
    }
  };

  const handleResendInvoice = async () => {
    setSendingMail(true);
    setMailStatus("");
    try {
      const res = await fetch(`/api/orders/${id}/invoice`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setMailStatus(data.error || "Could not send email.");
        return;
      }
      setMailStatus(`Invoice sent to ${order?.customerEmail}`);
    } finally {
      setSendingMail(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <div className="h-96 animate-pulse rounded-3xl bg-[#eceef1]" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="font-display text-2xl font-bold">Order not found</p>
        <Link
          href="/orders"
          className="mt-4 inline-block text-sm font-semibold underline"
        >
          Back to Order History
        </Link>
      </div>
    );
  }

  const isPaid = order.paymentStatus === "paid";
  const isPartial = order.paymentStatus === "partial";
  const isSettledOrPartial = isPaid || isPartial;
  const isPending = order.paymentStatus === "pending";
  const normalizedStatus =
    order.orderStatus === "placed" ? "confirmed" : order.orderStatus;
  const activeIdx = TRACK_STEPS.indexOf(normalizedStatus);
  const paymentBreakdown = formatOrderPaymentBreakdown({
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    totalInr: order.totalInr,
    onlinePaidInr: order.onlinePaidInr,
    cashPaidInr: order.cashPaidInr,
  });
  const cityState = [
    order.shippingAddress.city?.trim(),
    order.shippingAddress.state?.trim(),
  ]
    .filter(Boolean)
    .join(", ");
  const pin = order.shippingAddress.pincode?.trim();
  const locationLine =
    cityState && pin ? `${cityState} — ${pin}` : cityState || pin || "";

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href="/orders"
          className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-[#5e6470] uppercase hover:text-[#0b0c0e]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Order History</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          {isPending && order.orderSource !== "direct" && (
            <button
              type="button"
              disabled={retrying}
              onClick={handleRetryPayment}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#0d0e11] px-5 text-xs font-semibold text-white hover:bg-[#262930] disabled:opacity-55"
            >
              {retrying ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CreditCard className="h-3.5 w-3.5" />
              )}
              <span>
                {retrying
                  ? "Opening Payment..."
                  : `Try Payment Again — ${formatInr(order.totalInr)}`}
              </span>
            </button>
          )}

          {isSettledOrPartial && (
            <>
              {Boolean(order.customerEmail?.trim()) && (
                <button
                  type="button"
                  disabled={sendingMail}
                  onClick={handleResendInvoice}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#d6d9e0] bg-white px-4 text-xs font-semibold text-[#0b0c0e] hover:border-[#0b0c0e]"
                >
                  <Mail className="h-3.5 w-3.5" />
                  <span>{sendingMail ? "Sending..." : "Email Invoice"}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#0d0e11] px-4 text-xs font-semibold text-white"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print / Save PDF</span>
              </button>
            </>
          )}
        </div>
      </div>

      {isPaid && justPaid && (
        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3.5 text-xs font-medium text-emerald-900 print:hidden">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" />
          <span>
            Payment successful! Order {order.orderNumber} is confirmed and your
            invoice has been sent to {order.customerEmail}.
          </span>
        </div>
      )}

      {isPending && order.orderSource !== "direct" && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-amber-300 bg-amber-50 p-5 text-amber-950 print:hidden">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <p className="font-display text-sm font-bold">
                Payment Pending — Order Not Confirmed Yet
              </p>
              <p className="mt-0.5 text-xs text-amber-800">
                Complete your online payment to confirm this order, reserve stock,
                and generate your invoice.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={retrying}
            onClick={handleRetryPayment}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#0d0e11] px-5 text-xs font-semibold text-white hover:bg-[#262930] disabled:opacity-55"
          >
            {retrying ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CreditCard className="h-3.5 w-3.5" />
            )}
            <span>{retrying ? "Opening Payment..." : "Try Payment Again"}</span>
          </button>
        </div>
      )}

      {payError && (
        <p className="mt-3 rounded-xl bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700 print:hidden">
          {payError}
        </p>
      )}

      {mailStatus && (
        <p className="mt-3 rounded-xl bg-white px-4 py-2.5 font-mono text-xs text-[#0b0c0e] print:hidden">
          {mailStatus}
        </p>
      )}

      {/* Tracking Timeline (Confirmed / Paid Orders) */}
      {isSettledOrPartial && order.orderStatus !== "cancelled" && (
        <div className="mt-6 rounded-3xl border border-[#dfe2e7] bg-white p-5 sm:p-6 print:hidden">
          <p className="font-mono text-[11px] font-semibold text-[#5e6470] uppercase">
            Live Order Progress
          </p>
          <div className="mt-4 grid grid-cols-4 gap-2">
            {TRACK_STEPS.map((step, idx) => {
              const done = idx <= activeIdx;
              return (
                <div key={step} className="text-center">
                  <div
                    className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full border font-mono text-xs font-bold ${
                      done
                        ? "border-[#0d0e11] bg-[#0d0e11] text-white"
                        : "border-[#d6d9e0] bg-[#f6f7f9] text-[#888f9c]"
                    }`}
                  >
                    {done ? <CheckCircle2 className="h-4 w-4" /> : idx + 1}
                  </div>
                  <p className="mt-1.5 font-mono text-[10px] font-semibold uppercase text-[#262930]">
                    {step}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Order Document */}
      <div className="mt-6 overflow-hidden rounded-3xl border border-[#dfe2e7] bg-white shadow-xs print:border-none print:shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-4 bg-[#0d0e11] px-6 py-6 text-white sm:px-8">
          <div>
            <div className="font-display text-2xl font-bold tracking-[0.25em]">
              EINAR™
            </div>
            <p className="mt-1 font-mono text-[10px] tracking-[0.18em] text-[#9ea3ab] uppercase">
              The One Warrior • Quality T-Shirts India
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className="font-mono text-[10px] tracking-widest text-[#9ea3ab] uppercase">
              {isSettledOrPartial ? "Order Invoice" : "Order Summary"}
              {order.orderSource === "direct" ? " • Direct Billing" : ""}
            </p>
            <p className="mt-0.5 font-mono text-sm font-bold">
              {order.invoiceNumber}
            </p>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          <div className="grid grid-cols-1 gap-6 border-b border-[#eceef1] pb-6 sm:grid-cols-2">
            <div>
              <p className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                Billed & Shipped To
              </p>
              <p className="mt-1.5 font-display text-base font-bold text-[#0b0c0e]">
                {order.shippingAddress.recipientName}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#454a54]">
                {order.shippingAddress.line1 && (
                  <>
                    {order.shippingAddress.line1}
                    {order.shippingAddress.line2
                      ? `, ${order.shippingAddress.line2}`
                      : ""}
                    <br />
                  </>
                )}
                {locationLine && (
                  <>
                    {locationLine}
                    <br />
                  </>
                )}
                Phone: {order.shippingAddress.phone}
                {order.customerEmail ? (
                  <>
                    <br />
                    Email: {order.customerEmail}
                  </>
                ) : null}
              </p>
            </div>

            <div className="sm:text-right">
              <p className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                Order & Payment Details
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#262930]">
                Order ID: <strong>{order.orderNumber}</strong>
                {order.orderSource === "direct" ? " (Direct Billing)" : ""}
                <br />
                Date: {formatIndianDateTime(order.createdAt)} IST
                <br />
                Order Status:{" "}
                <strong className="uppercase">
                  {isPending ? "pending" : order.orderStatus}
                </strong>
                <br />
                Payment Status:{" "}
                <strong className="uppercase">{order.paymentStatus}</strong> (
                {paymentBreakdown.methodLabel})
                {paymentBreakdown.splitLabel && (
                  <>
                    <br />
                    {paymentBreakdown.splitLabel}
                  </>
                )}
                {order.razorpayPaymentId && (
                  <>
                    <br />
                    Payment Ref: {order.razorpayPaymentId}
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="mt-6 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#dfe2e7] bg-[#f6f7f9] font-mono text-[10px] uppercase text-[#5e6470]">
                  <th className="px-3 py-3">Item</th>
                  <th className="px-3 py-3 text-center">Qty</th>
                  <th className="px-3 py-3 text-right">Unit Price</th>
                  <th className="px-3 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eceef1]">
                {order.items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-3 py-3.5">
                      <p className="font-semibold text-[#0b0c0e]">
                        {item.productName}
                      </p>
                      <p className="font-mono text-[11px] text-[#5e6470]">
                        {item.skuCode} • Size {item.sizeCode} •{" "}
                        {item.colourName}
                      </p>
                    </td>
                    <td className="px-3 py-3.5 text-center font-mono">
                      {item.quantity}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono">
                      {formatInr(item.unitPriceInr)}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono font-bold">
                      {formatInr(item.lineTotalInr)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-6 flex justify-end">
            <div className="w-full max-w-xs space-y-2 text-sm">
              <div className="flex justify-between text-[#5e6470]">
                <span>Subtotal</span>
                <span>{formatInr(order.subtotalInr)}</span>
              </div>
              <div className="flex justify-between text-[#5e6470]">
                <span>Delivery Charge</span>
                <span>
                  {order.shippingInr === 0
                    ? "FREE"
                    : formatInr(order.shippingInr)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#0b0c0e] pt-3 font-display text-lg font-bold text-[#0b0c0e]">
                <span>
                  {isPaid
                    ? "Total Paid"
                    : isPartial
                      ? "Total Bill"
                      : "Total Payable"}
                </span>
                <span>{formatInr(order.totalInr)}</span>
              </div>
              {paymentBreakdown.balanceDueInr > 0 && isPartial && (
                <>
                  <div className="flex justify-between text-xs text-[#262930]">
                    <span>Amount Collected</span>
                    <span className="font-semibold">
                      {formatInr(paymentBreakdown.collectedInr)}
                    </span>
                  </div>
                  <div className="flex justify-between text-xs font-bold text-amber-700">
                    <span>Balance Due</span>
                    <span>{formatInr(paymentBreakdown.balanceDueInr)}</span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
