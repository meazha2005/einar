"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  CheckCircle2,
  ExternalLink,
  Mail,
  MessageCircle,
  Minus,
  Plus,
  Receipt,
  Search,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { useStore } from "@/components/StoreProvider";
import type { ProductRecord } from "@/lib/products";
import type { ProductCategoryRecord } from "@/lib/categories";
import {
  INDIAN_STATES,
  buildOrderWhatsAppMessage,
  calculateOrderTotals,
  formatCategoryDisplayName,
  formatIndianDateTime,
  formatIndianWhatsAppPhone,
  formatInr,
  formatOrderPaymentBreakdown,
  getProductDiscount,
} from "@/lib/format";

interface BillLineItem {
  productId: number;
  skuCode: string;
  productName: string;
  productImage: string;
  colourName: string;
  swatchHex: string;
  sizeCode: string;
  unitPriceInr: number;
  quantity: number;
  maxStock: number;
}

interface CreatedDirectOrder {
  id: number;
  orderNumber: string;
  invoiceNumber: string;
  orderSource: "direct";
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
  totalInr: number;
  onlinePaidInr: number;
  cashPaidInr: number;
  balanceDueInr: number;
  paymentMethod: "online" | "cash" | "split";
  paymentStatus: string;
  orderStatus: string;
  razorpayPaymentId: string | null;
  createdAt: string;
  items: {
    skuCode: string;
    productName: string;
    sizeCode: string;
    colourName: string;
    unitPriceInr: number;
    quantity: number;
    lineTotalInr: number;
  }[];
}

export default function AdminDirectBillingPage() {
  const { user, authLoading } = useStore();
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [categoryLabels, setCategoryLabels] = useState<Record<string, string>>(
    {}
  );
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [search, setSearch] = useState("");

  // Customer Details
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");

  // Delivery / Address
  const [isPickup, setIsPickup] = useState(true);
  const [line1, setLine1] = useState("");
  const [line2, setLine2] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("Tamil Nadu");
  const [pincode, setPincode] = useState("");
  const [shippingOverride, setShippingOverride] = useState<string>("0");

  // Bill Items
  const [billItems, setBillItems] = useState<BillLineItem[]>([]);

  // Payment & Fulfillment
  const [paymentMode, setPaymentMode] = useState<"online" | "cash" | "split">(
    "cash"
  );
  const [onlineInput, setOnlineInput] = useState<string>("0");
  const [cashInput, setCashInput] = useState<string>("0");
  const [paymentReference, setPaymentReference] = useState("");
  const [orderStatus, setOrderStatus] = useState<
    "confirmed" | "packed" | "shipped" | "delivered"
  >("delivered");
  const [notes, setNotes] = useState("");
  const [sendEmail, setSendEmail] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [createdResult, setCreatedResult] = useState<{
    order: CreatedDirectOrder;
    invoiceSent: boolean;
    mailError?: string;
  } | null>(null);

  const refreshProducts = useCallback(async () => {
    if (authLoading || user?.role !== "admin") return;
    try {
      const res = await fetch("/api/admin/products", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setProducts(data.products || []);
      }
    } finally {
      setLoadingProducts(false);
    }
  }, [authLoading, user]);

  useEffect(() => {
    if (authLoading || user?.role !== "admin") return;
    let active = true;
    Promise.all([
      fetch("/api/admin/products", { cache: "no-store" }).then((res) =>
        res.ok ? res.json() : null
      ),
      fetch("/api/admin/categories", { cache: "no-store" }).then((res) =>
        res.ok ? res.json() : null
      ),
    ])
      .then(([prodData, catData]) => {
        if (!active) return;
        if (prodData) {
          setProducts(prodData.products || []);
        }
        if (Array.isArray(catData?.categories)) {
          const map: Record<string, string> = {};
          for (const c of catData.categories as ProductCategoryRecord[]) {
            map[c.slug.toLowerCase()] = c.name;
          }
          setCategoryLabels(map);
        }
      })
      .finally(() => {
        if (active) setLoadingProducts(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, user]);

  const subtotalInr = useMemo(
    () =>
      billItems.reduce((sum, item) => sum + item.unitPriceInr * item.quantity, 0),
    [billItems]
  );

  const shippingInr = useMemo(() => {
    const parsed = Number.parseInt(shippingOverride, 10);
    if (!Number.isNaN(parsed) && parsed >= 0) return parsed;
    return 0;
  }, [shippingOverride]);

  const totalInr = subtotalInr + shippingInr;

  const onlinePaidNum = useMemo(() => {
    if (paymentMode === "online") return totalInr;
    if (paymentMode === "cash") return 0;
    const parsed = Number.parseInt(onlineInput, 10);
    return Number.isNaN(parsed) || parsed < 0 ? 0 : parsed;
  }, [paymentMode, totalInr, onlineInput]);

  const cashPaidNum = useMemo(() => {
    if (paymentMode === "cash") return totalInr;
    if (paymentMode === "online") return 0;
    const parsed = Number.parseInt(cashInput, 10);
    return Number.isNaN(parsed) || parsed < 0 ? 0 : parsed;
  }, [paymentMode, totalInr, cashInput]);

  const collectedNum = onlinePaidNum + cashPaidNum;
  const balanceDueNum = Math.max(0, totalInr - collectedNum);
  const isOverpaid = totalInr > 0 && collectedNum > totalInr;

  const handleTogglePickup = (pickup: boolean) => {
    setIsPickup(pickup);
    if (pickup) {
      setShippingOverride("0");
      setOrderStatus("delivered");
    } else {
      const fee = calculateOrderTotals(Math.max(1, subtotalInr), state).shippingInr;
      setShippingOverride(String(fee));
      setOrderStatus("confirmed");
    }
  };

  const handleStateChange = (nextState: string) => {
    setState(nextState);
    if (!isPickup) {
      const fee = calculateOrderTotals(Math.max(1, subtotalInr), nextState).shippingInr;
      setShippingOverride(String(fee));
    }
  };

  const handleSwitchPaymentMode = (mode: "online" | "cash" | "split") => {
    setPaymentMode(mode);
    if (mode === "split") {
      const halfOnline = Math.floor(totalInr / 2);
      setOnlineInput(String(halfOnline));
      setCashInput(String(Math.max(0, totalInr - halfOnline)));
    }
  };

  const handleAddProductSize = (
    product: ProductRecord,
    sizeCode: string,
    availableStock: number
  ) => {
    if (availableStock <= 0) return;
    setErrorMsg("");

    setBillItems((prev) => {
      const idx = prev.findIndex(
        (it) => it.productId === product.id && it.sizeCode === sizeCode
      );
      if (idx >= 0) {
        const existing = prev[idx];
        if (existing.quantity >= availableStock) {
          setErrorMsg(
            `Only ${availableStock} units available in stock for ${product.name} (${sizeCode}).`
          );
          return prev;
        }
        const next = [...prev];
        next[idx] = { ...existing, quantity: existing.quantity + 1 };
        return next;
      }

      return [
        ...prev,
        {
          productId: product.id,
          skuCode: product.skuCode,
          productName: product.name,
          productImage: product.primaryImage,
          colourName: product.colourName,
          swatchHex: product.swatchHex,
          sizeCode,
          unitPriceInr: product.priceInr,
          quantity: 1,
          maxStock: availableStock,
        },
      ];
    });
  };

  const updateLineQty = (productId: number, sizeCode: string, delta: number) => {
    setBillItems((prev) =>
      prev
        .map((it) => {
          if (it.productId !== productId || it.sizeCode !== sizeCode) return it;
          const nextQty = Math.min(it.maxStock, it.quantity + delta);
          if (nextQty <= 0) return null;
          return { ...it, quantity: nextQty };
        })
        .filter((x): x is BillLineItem => x !== null)
    );
  };

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (!q) return true;
      const catLabel = formatCategoryDisplayName(p.category, categoryLabels);
      return (
        p.name.toLowerCase().includes(q) ||
        p.skuCode.toLowerCase().includes(q) ||
        p.colourName.toLowerCase().includes(q) ||
        catLabel.toLowerCase().includes(q) ||
        p.fitType.toLowerCase().includes(q)
      );
    });
  }, [products, search, categoryLabels]);

  const handleSubmitBill = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (!customerName.trim() || customerName.trim().length < 2) {
      setErrorMsg("Customer full name is required.");
      return;
    }
    if (!/^[0-9+\-\s]{8,20}$/.test(customerPhone.trim())) {
      setErrorMsg("Enter a valid customer phone number.");
      return;
    }
    if (billItems.length === 0) {
      setErrorMsg("Add at least one t-shirt to the direct bill.");
      return;
    }
    if (collectedNum <= 0) {
      setErrorMsg("Collected amount (Online + Cash) must be at least ₹1.");
      return;
    }
    if (collectedNum > totalInr) {
      setErrorMsg(
        `Online + Cash total (${formatInr(collectedNum)}) cannot exceed total bill (${formatInr(totalInr)}).`
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/direct-billing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          customerEmail: customerEmail.trim(),
          isPickup,
          address: {
            line1: line1.trim(),
            line2: line2.trim(),
            city: city.trim(),
            state,
            pincode: pincode.trim(),
          },
          shippingInr,
          items: billItems.map((it) => ({
            productId: it.productId,
            sizeCode: it.sizeCode,
            quantity: it.quantity,
          })),
          paymentMethod: paymentMode,
          onlinePaidInr: onlinePaidNum,
          cashPaidInr: cashPaidNum,
          paymentReference: paymentReference.trim(),
          orderStatus,
          notes: notes.trim(),
          sendEmail: Boolean(customerEmail.trim()) && sendEmail,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(data?.error || "Could not create direct bill.");
        return;
      }

      setCreatedResult({
        order: data.order,
        invoiceSent: Boolean(data.invoiceSent),
        mailError: data.mailError,
      });
      refreshProducts();
    } catch {
      setErrorMsg("Network error while creating direct bill.");
    } finally {
      setSubmitting(false);
    }
  };

  const resetForNextBill = () => {
    setCustomerName("");
    setCustomerPhone("");
    setCustomerEmail("");
    setLine1("");
    setLine2("");
    setCity("");
    setPincode("");
    setBillItems([]);
    setOnlineInput("0");
    setCashInput("0");
    setPaymentReference("");
    setNotes("");
    setErrorMsg("");
    setCreatedResult(null);
  };

  const openWhatsAppInvoice = (order: CreatedDirectOrder) => {
    const phoneDigits = formatIndianWhatsAppPhone(
      order.shippingAddress.phone || order.customerPhone
    );
    const msg = buildOrderWhatsAppMessage({
      orderNumber: order.orderNumber,
      invoiceNumber: order.invoiceNumber,
      orderSource: "direct",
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
    const url = `https://wa.me/${phoneDigits}?text=${encodeURIComponent(msg)}`;
    const popup = window.open(url, "_blank", "noopener,noreferrer");
    if (!popup) {
      window.location.href = url;
    }
  };

  if (createdResult) {
    const ord = createdResult.order;
    const payInfo = formatOrderPaymentBreakdown({
      paymentMethod: ord.paymentMethod,
      paymentStatus: ord.paymentStatus,
      totalInr: ord.totalInr,
      onlinePaidInr: ord.onlinePaidInr,
      cashPaidInr: ord.cashPaidInr,
    });

    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="rounded-3xl border border-emerald-200 bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#eceef1] pb-5">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#ff4d00] px-2.5 py-0.5 font-mono text-[10px] font-bold text-white uppercase">
                    Direct Billing
                  </span>
                  <span className="font-mono text-xs text-[#5e6470]">
                    {formatIndianDateTime(ord.createdAt)} IST
                  </span>
                </div>
                <h1 className="mt-1 font-display text-2xl font-bold text-[#0b0c0e]">
                  Bill Generated — {ord.orderNumber}
                </h1>
                <p className="mt-0.5 font-mono text-xs text-[#5e6470]">
                  Invoice {ord.invoiceNumber} • Inventory deducted automatically
                </p>
              </div>
            </div>

            <div className="text-left sm:text-right">
              <p className="font-display text-2xl font-bold text-[#0b0c0e]">
                {formatInr(ord.totalInr)}
              </p>
              <p className="font-mono text-[11px] font-semibold text-emerald-700 uppercase">
                {payInfo.methodLabel}
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 rounded-2xl bg-[#f6f7f9] p-4 text-xs sm:grid-cols-2">
            <div>
              <p className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                Customer
              </p>
              <p className="mt-1 font-semibold text-[#0b0c0e]">
                {ord.customerName}
              </p>
              <p className="text-[#454a54]">Phone: {ord.customerPhone}</p>
              {ord.customerEmail && (
                <p className="text-[#454a54]">
                  Email: {ord.customerEmail}{" "}
                  {createdResult.invoiceSent
                    ? "• Invoice emailed"
                    : createdResult.mailError
                      ? `• Email note: ${createdResult.mailError}`
                      : ""}
                </p>
              )}
            </div>
            <div>
              <p className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                Payment Breakdown
              </p>
              <p className="mt-1 text-[#0b0c0e]">
                Online Paid: <strong>{formatInr(ord.onlinePaidInr)}</strong>
              </p>
              <p className="text-[#0b0c0e]">
                Cash Paid: <strong>{formatInr(ord.cashPaidInr)}</strong>
              </p>
              {ord.balanceDueInr > 0 && (
                <p className="font-bold text-amber-700">
                  Balance Due: {formatInr(ord.balanceDueInr)}
                </p>
              )}
            </div>
          </div>

          <div className="mt-4 space-y-2">
            {ord.items.map((it) => (
              <div
                key={`${it.skuCode}-${it.sizeCode}`}
                className="flex items-center justify-between rounded-xl border border-[#eceef1] px-4 py-2.5 text-xs"
              >
                <span>
                  <strong>{it.productName}</strong> ({it.skuCode} • Size{" "}
                  {it.sizeCode}) × {it.quantity}
                </span>
                <span className="font-mono font-bold">
                  {formatInr(it.lineTotalInr)}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => openWhatsAppInvoice(ord)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#0d0e11] px-5 text-xs font-semibold text-white hover:bg-[#262930]"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Send WhatsApp Invoice</span>
            </button>

            <Link
              href={`/orders/${ord.id}`}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#d6d9e0] bg-white px-5 text-xs font-semibold text-[#0b0c0e] hover:border-[#0b0c0e]"
            >
              <ExternalLink className="h-4 w-4" />
              <span>View / Print Invoice</span>
            </Link>

            <Link
              href="/admin/orders?source=direct"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#d6d9e0] bg-white px-5 text-xs font-semibold text-[#0b0c0e] hover:border-[#0b0c0e]"
            >
              <span>All Direct Bills</span>
            </Link>

            <button
              type="button"
              onClick={resetForNextBill}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#ff4d00] px-5 text-xs font-semibold text-white hover:opacity-90"
            >
              <Plus className="h-4 w-4" />
              <span>New Direct Bill</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmitBill} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="font-mono text-[11px] font-medium tracking-[0.2em] text-[#ff4d00] uppercase">
            Counter & Walk-In POS
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#0b0c0e] sm:text-3xl">
            DIRECT BILLING
          </h1>
        </div>

        <Link
          href="/admin/orders?source=direct"
          className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#d6d9e0] bg-white px-4 text-xs font-semibold text-[#0b0c0e] hover:border-[#0b0c0e]"
        >
          <Receipt className="h-4 w-4" />
          <span>View Direct Bills</span>
        </Link>
      </div>

      {errorMsg && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left Column: Customer, Address, Product Picker */}
        <div className="space-y-6 xl:col-span-7">
          {/* Customer Details */}
          <div className="rounded-3xl border border-[#dfe2e7] bg-white p-5 sm:p-6">
            <h2 className="font-display text-base font-bold text-[#0b0c0e]">
              1. Customer Details
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                  Customer Name *
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Full name"
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#d6d9e0] px-3.5 text-sm"
                />
              </div>

              <div>
                <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#d6d9e0] px-3.5 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                  Email (Optional)
                </label>
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="customer@email.com (optional — used for invoice email)"
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#d6d9e0] px-3.5 text-sm"
                />
              </div>
            </div>
          </div>

          {/* Address & Delivery */}
          <div className="rounded-3xl border border-[#dfe2e7] bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[#0b0c0e]">
                2. Address & Delivery
              </h2>
              <div className="inline-flex rounded-full bg-[#f2f3f5] p-1">
                <button
                  type="button"
                  onClick={() => handleTogglePickup(true)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    isPickup
                      ? "bg-[#0d0e11] text-white"
                      : "text-[#5e6470] hover:text-[#0b0c0e]"
                  }`}
                >
                  Counter Pickup
                </button>
                <button
                  type="button"
                  onClick={() => handleTogglePickup(false)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    !isPickup
                      ? "bg-[#0d0e11] text-white"
                      : "text-[#5e6470] hover:text-[#0b0c0e]"
                  }`}
                >
                  Ship to Address
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                  Street / Flat / Building {isPickup ? "(Optional)" : ""}
                </label>
                <input
                  type="text"
                  value={line1}
                  onChange={(e) => setLine1(e.target.value)}
                  placeholder={
                    isPickup
                      ? "Optional — defaults to In-Store / Counter Pickup"
                      : "House / Flat / Street address"
                  }
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#d6d9e0] px-3.5 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                  Area / Landmark (Optional)
                </label>
                <input
                  type="text"
                  value={line2}
                  onChange={(e) => setLine2(e.target.value)}
                  placeholder="Area or landmark"
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#d6d9e0] px-3.5 text-sm"
                />
              </div>

              <div>
                <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                  City
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City"
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#d6d9e0] px-3.5 text-sm"
                />
              </div>

              <div>
                <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                  State
                </label>
                <select
                  value={state}
                  onChange={(e) => handleStateChange(e.target.value)}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#d6d9e0] bg-white px-3.5 text-sm"
                >
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                  PIN Code
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value.replace(/\D/g, ""))}
                  placeholder="6-digit PIN"
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#d6d9e0] px-3.5 text-sm"
                />
              </div>

              <div>
                <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                  Delivery Charge (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  max={10000}
                  value={shippingOverride}
                  onChange={(e) => setShippingOverride(e.target.value)}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#d6d9e0] px-3.5 font-mono text-sm"
                />
              </div>
            </div>
          </div>

          {/* Product Picker */}
          <div className="rounded-3xl border border-[#dfe2e7] bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-base font-bold text-[#0b0c0e]">
                3. Add Products
              </h2>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5e6470]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search SKU, name, colour..."
                  className="min-h-[38px] w-full rounded-full border border-[#d6d9e0] pr-3.5 pl-9 text-xs"
                />
              </div>
            </div>

            {loadingProducts ? (
              <div className="mt-4 h-48 animate-pulse rounded-2xl bg-[#eceef1]" />
            ) : filteredProducts.length === 0 ? (
              <p className="mt-4 rounded-2xl border border-dashed border-[#dfe2e7] p-6 text-center text-xs text-[#5e6470]">
                No matching products found.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {filteredProducts.map((product) => {
                  const catLabel = formatCategoryDisplayName(
                    product.category,
                    categoryLabels
                  );
                  const discount = getProductDiscount(
                    product.priceInr,
                    product.compareAtInr
                  );
                  return (
                    <div
                      key={product.id}
                      className="rounded-2xl border border-[#eceef1] p-4 transition-colors hover:border-[#cfd3db]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="relative h-14 w-12 shrink-0 overflow-hidden rounded-xl bg-[#f4f5f7]">
                            <Image
                              src={product.primaryImage}
                              alt={product.name}
                              fill
                              sizes="48px"
                              className="object-cover"
                            />
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[10px] font-bold text-[#5e6470]">
                                {product.skuCode}
                              </span>
                              <span className="rounded bg-[#f2f3f5] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#262930] uppercase">
                                {catLabel}
                              </span>
                              {!product.isActive && (
                                <span className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-amber-800 uppercase">
                                  Hidden
                                </span>
                              )}
                            </div>
                            <p className="font-display text-sm font-bold text-[#0b0c0e]">
                              {product.name}
                            </p>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#5e6470]">
                              <span
                                className="inline-block h-2.5 w-2.5 rounded-full border border-black/15"
                                style={{ backgroundColor: product.swatchHex }}
                              />
                              <span>
                                {product.colourName}
                                {product.fitType &&
                                product.fitType.trim().toLowerCase() !==
                                  catLabel.toLowerCase()
                                  ? ` • ${product.fitType}`
                                  : ""}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="text-right">
                          <p className="font-display text-base font-bold text-[#0b0c0e]">
                            {formatInr(product.priceInr)}
                          </p>
                          {discount.hasDiscount && discount.originalPriceInr && (
                            <p className="font-mono text-[10px] text-[#5e6470]">
                              <span className="line-through">
                                {formatInr(discount.originalPriceInr)}
                              </span>{" "}
                              <span className="font-bold text-[#ff4d00]">
                                {discount.discountPercent}% OFF
                              </span>
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-2">
                        {product.sizes.map((sizeCode) => {
                          const invRow = product.inventory.find(
                            (i) => i.sizeCode === sizeCode
                          );
                          const stockQty = invRow?.stockQty ?? 0;
                          const inCart =
                            billItems.find(
                              (b) =>
                                b.productId === product.id &&
                                b.sizeCode === sizeCode
                            )?.quantity ?? 0;
                          const remaining = Math.max(0, stockQty - inCart);

                          return (
                            <button
                              key={sizeCode}
                              type="button"
                              disabled={remaining <= 0}
                              onClick={() =>
                                handleAddProductSize(product, sizeCode, stockQty)
                              }
                              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[#d6d9e0] bg-[#f8f9fb] px-3 font-mono text-xs font-semibold text-[#0b0c0e] transition-colors hover:border-[#0b0c0e] hover:bg-[#0d0e11] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Plus className="h-3 w-3" />
                              <span>{sizeCode}</span>
                              <span className="text-[10px] opacity-70">
                                ({remaining})
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Current Bill + Split Payment */}
        <div className="xl:col-span-5">
          <div className="sticky top-6 space-y-5 rounded-3xl border border-[#dfe2e7] bg-white p-5 sm:p-6">
            <div className="flex items-center justify-between border-b border-[#eceef1] pb-4">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-4 w-4 text-[#ff4d00]" />
                <h2 className="font-display text-base font-bold text-[#0b0c0e]">
                  Bill Summary ({billItems.reduce((s, x) => s + x.quantity, 0)})
                </h2>
              </div>
              {billItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setBillItems([])}
                  className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase hover:text-red-600"
                >
                  Clear All
                </button>
              )}
            </div>

            {billItems.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-[#dfe2e7] p-6 text-center text-xs text-[#5e6470]">
                Select product sizes on the left to add them to this bill.
              </p>
            ) : (
              <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
                {billItems.map((it) => (
                  <div
                    key={`${it.productId}-${it.sizeCode}`}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-[#f6f7f9] p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-[#0b0c0e]">
                        {it.productName}
                      </p>
                      <p className="font-mono text-[10px] text-[#5e6470]">
                        {it.skuCode} • {it.sizeCode} • {formatInr(it.unitPriceInr)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        onClick={() =>
                          updateLineQty(it.productId, it.sizeCode, -1)
                        }
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#d6d9e0] bg-white"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-6 text-center font-mono text-xs font-bold">
                        {it.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        disabled={it.quantity >= it.maxStock}
                        onClick={() =>
                          updateLineQty(it.productId, it.sizeCode, 1)
                        }
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#d6d9e0] bg-white disabled:opacity-40"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>

                    <div className="text-right">
                      <p className="font-mono text-xs font-bold text-[#0b0c0e]">
                        {formatInr(it.unitPriceInr * it.quantity)}
                      </p>
                      <button
                        type="button"
                        aria-label="Remove item"
                        onClick={() =>
                          updateLineQty(it.productId, it.sizeCode, -it.quantity)
                        }
                        className="mt-0.5 text-[#888f9c] hover:text-red-600"
                      >
                        <Trash2 className="ml-auto h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Totals */}
            <div className="space-y-1.5 border-t border-[#eceef1] pt-4 text-xs">
              <div className="flex justify-between text-[#5e6470]">
                <span>Subtotal</span>
                <span className="font-mono">{formatInr(subtotalInr)}</span>
              </div>
              <div className="flex justify-between text-[#5e6470]">
                <span>Delivery Charge</span>
                <span className="font-mono">
                  {shippingInr === 0 ? "FREE" : formatInr(shippingInr)}
                </span>
              </div>
              <div className="flex justify-between pt-1.5 font-display text-lg font-bold text-[#0b0c0e]">
                <span>Grand Total</span>
                <span>{formatInr(totalInr)}</span>
              </div>
            </div>

            {/* Payment Mode Selection */}
            <div className="space-y-3 border-t border-[#eceef1] pt-4">
              <p className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                Payment Mode *
              </p>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: "online" as const, label: "Online" },
                  { id: "cash" as const, label: "Cash" },
                  { id: "split" as const, label: "Online + Cash" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSwitchPaymentMode(opt.id)}
                    className={`min-h-[40px] rounded-xl border px-2 text-xs font-semibold transition-colors ${
                      paymentMode === opt.id
                        ? "border-[#0d0e11] bg-[#0d0e11] text-white"
                        : "border-[#d6d9e0] bg-[#f8f9fb] text-[#0b0c0e] hover:border-[#0b0c0e]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {paymentMode === "split" && (
                <div className="space-y-3 rounded-2xl border border-[#dfe2e7] bg-[#f8f9fb] p-3.5">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                        Online Paid (₹)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={totalInr}
                        value={onlineInput}
                        onChange={(e) => setOnlineInput(e.target.value)}
                        className="mt-1 min-h-[38px] w-full rounded-xl border border-[#d6d9e0] bg-white px-3 font-mono text-xs font-bold"
                      />
                    </div>
                    <div>
                      <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                        Cash Paid (₹)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={totalInr}
                        value={cashInput}
                        onChange={(e) => setCashInput(e.target.value)}
                        className="mt-1 min-h-[38px] w-full rounded-xl border border-[#d6d9e0] bg-white px-3 font-mono text-xs font-bold"
                      />
                    </div>
                  </div>

                  {totalInr > 0 && balanceDueNum > 0 && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setCashInput(String(Math.max(0, totalInr - onlinePaidNum)))
                        }
                        className="rounded-full border border-[#d6d9e0] bg-white px-2.5 py-1 font-mono text-[10px] font-semibold hover:border-[#0b0c0e]"
                      >
                        Fill ₹{Math.max(0, totalInr - onlinePaidNum)} in Cash
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setOnlineInput(String(Math.max(0, totalInr - cashPaidNum)))
                        }
                        className="rounded-full border border-[#d6d9e0] bg-white px-2.5 py-1 font-mono text-[10px] font-semibold hover:border-[#0b0c0e]"
                      >
                        Fill ₹{Math.max(0, totalInr - cashPaidNum)} in Online
                      </button>
                    </div>
                  )}

                  <div className="flex items-center justify-between border-t border-[#dfe2e7] pt-2 text-xs">
                    <span className="text-[#5e6470]">
                      Collected:{" "}
                      <strong className="text-[#0b0c0e]">
                        {formatInr(collectedNum)}
                      </strong>
                    </span>
                    {isOverpaid ? (
                      <span className="font-mono text-[10px] font-bold text-red-600 uppercase">
                        Exceeds Total
                      </span>
                    ) : balanceDueNum === 0 && totalInr > 0 ? (
                      <span className="font-mono text-[10px] font-bold text-emerald-700 uppercase">
                        Fully Paid
                      </span>
                    ) : (
                      <span className="font-mono text-[10px] font-bold text-amber-700 uppercase">
                        Balance Due: {formatInr(balanceDueNum)}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {(paymentMode === "online" ||
                (paymentMode === "split" && onlinePaidNum > 0)) && (
                <div>
                  <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                    Online Payment Ref / UPI Txn ID (Optional)
                  </label>
                  <input
                    type="text"
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    placeholder="UPI ref / Card slip / Txn ID"
                    className="mt-1 min-h-[38px] w-full rounded-xl border border-[#d6d9e0] px-3 font-mono text-xs"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                    Order Status
                  </label>
                  <select
                    value={orderStatus}
                    onChange={(e) =>
                      setOrderStatus(
                        e.target.value as
                          | "confirmed"
                          | "packed"
                          | "shipped"
                          | "delivered"
                      )
                    }
                    className="mt-1 min-h-[38px] w-full rounded-xl border border-[#d6d9e0] bg-white px-3 font-mono text-xs font-semibold uppercase"
                  >
                    <option value="confirmed">CONFIRMED</option>
                    <option value="packed">PACKED</option>
                    <option value="shipped">SHIPPED</option>
                    <option value="delivered">DELIVERED</option>
                  </select>
                </div>

                <div>
                  <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                    Bill Note (Optional)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Counter / remarks..."
                    className="mt-1 min-h-[38px] w-full rounded-xl border border-[#d6d9e0] px-3 text-xs"
                  />
                </div>
              </div>

              {customerEmail.trim() && (
                <label className="flex cursor-pointer items-center gap-2 text-xs text-[#262930]">
                  <input
                    type="checkbox"
                    checked={sendEmail}
                    onChange={(e) => setSendEmail(e.target.checked)}
                    className="h-4 w-4 rounded border-[#d6d9e0]"
                  />
                  <Mail className="h-3.5 w-3.5 text-[#5e6470]" />
                  <span>Email invoice to {customerEmail.trim()}</span>
                </label>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting || billItems.length === 0 || isOverpaid}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#0d0e11] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#262930] disabled:opacity-50"
            >
              <Receipt className="h-4 w-4" />
              <span>
                {submitting
                  ? "Generating Bill..."
                  : balanceDueNum > 0 && collectedNum > 0
                    ? `Generate Partial Bill (${formatInr(collectedNum)} Paid)`
                    : `Generate Direct Bill — ${formatInr(totalInr)}`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
