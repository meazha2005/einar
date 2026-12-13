"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, Mail, MapPin, ShieldCheck } from "lucide-react";
import { useStore } from "@/components/StoreProvider";
import {
  calculateOrderTotals,
  formatInr,
  INDIAN_STATES,
  isTamilNaduState,
} from "@/lib/format";
import {
  loadGatewayScript,
  openSecurePaymentModal,
} from "@/lib/paymentClient";

interface AddressOption {
  id: number;
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

export default function CheckoutPage() {
  const router = useRouter();
  const { user, authLoading, cartItems, refreshAuthAndData, getSessionId } =
    useStore();

  const [addresses, setAddresses] = useState<AddressOption[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | "new">(
    "new"
  );
  const [newAddress, setNewAddress] = useState({
    recipientName: "",
    phone: "",
    line1: "",
    line2: "",
    city: "",
    state: "Tamil Nadu",
    pincode: "",
    saveAddress: true,
  });

  const [notes, setNotes] = useState("");
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState("");

  // Preload checkout gateway script across desktop & mobile browsers
  useEffect(() => {
    void loadGatewayScript();
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    fetch("/api/addresses", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (data?.addresses) {
          const list: AddressOption[] = data.addresses;
          setAddresses(list);
          if (list.length > 0) {
            const def = list.find((a) => a.isDefault) ?? list[0];
            setSelectedAddressId(def.id);
          }
        }
        setNewAddress((prev) => ({
          ...prev,
          recipientName: prev.recipientName || user.name,
          phone: prev.phone || user.phone || "",
        }));
      });
    return () => {
      active = false;
    };
  }, [user]);

  const subtotal = cartItems.reduce(
    (sum, item) => sum + item.priceInr * item.quantity,
    0
  );
  const selectedSavedAddress =
    selectedAddressId !== "new"
      ? addresses.find((a) => a.id === selectedAddressId)
      : undefined;
  const activeShippingState = selectedSavedAddress
    ? selectedSavedAddress.state
    : newAddress.state;
  const totals = calculateOrderTotals(subtotal, activeShippingState);

  const handlePayNow = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!user) {
      router.push("/login?redirect=/checkout");
      return;
    }

    setPaying(true);
    try {
      const payload =
        selectedAddressId === "new"
          ? {
              address: newAddress,
              notes,
              sessionId: getSessionId(),
            }
          : {
              addressId: selectedAddressId,
              notes,
              sessionId: getSessionId(),
            };

      const createRes = await fetch("/api/checkout/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const orderData = await createRes.json();
      if (!createRes.ok) {
        setError(orderData.error || "Could not start checkout. Please try again.");
        setPaying(false);
        return;
      }

      await openSecurePaymentModal({
        keyId: orderData.keyId,
        amountPaise: orderData.amountPaise,
        currency: orderData.currency,
        orderId: orderData.orderId,
        orderNumber: orderData.orderNumber,
        gatewayOrderId: orderData.razorpayOrderId,
        prefill: orderData.prefill,
        sessionId: getSessionId(),
        onSuccess: async () => {
          await refreshAuthAndData();
          router.refresh();
          setPaying(false);
          router.replace(`/orders/${orderData.orderId}?paid=1`);
        },
        onError: (msg) => {
          setError(msg);
          setPaying(false);
        },
        onCancel: () => {
          setPaying(false);
        },
      });
    } catch {
      setError("Network error while starting checkout.");
      setPaying(false);
    }
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <div className="h-64 animate-pulse rounded-3xl bg-[#eceef1]" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <div className="rounded-3xl border border-[#dfe2e7] bg-white p-8">
          <Lock className="mx-auto h-9 w-9 text-[#0b0c0e]" />
          <h1 className="mt-4 font-display text-2xl font-bold text-[#0b0c0e]">
            SIGN IN TO CHECKOUT
          </h1>
          <p className="mt-2 text-sm text-[#5e6470]">
            Sign in or create an account so we can email your order invoice and
            save your order history. Your shopping bag will be preserved.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link
              href="/login?redirect=/checkout"
              className="inline-flex min-h-[46px] items-center justify-center rounded-full bg-[#0d0e11] px-7 text-xs font-semibold tracking-wider text-white uppercase"
            >
              Sign In
            </Link>
            <Link
              href="/register?redirect=/checkout"
              className="inline-flex min-h-[46px] items-center justify-center rounded-full border border-[#d6d9e0] bg-[#f6f7f9] px-7 text-xs font-semibold tracking-wider text-[#0b0c0e] uppercase"
            >
              Create Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (cartItems.length === 0) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <div className="rounded-3xl border border-[#dfe2e7] bg-white p-8">
          <h1 className="font-display text-2xl font-bold text-[#0b0c0e]">
            YOUR BAG IS EMPTY
          </h1>
          <p className="mt-2 text-sm text-[#5e6470]">
            Add t-shirts from the store before proceeding to billing.
          </p>
          <Link
            href="/shop"
            className="mt-6 inline-flex min-h-[46px] items-center justify-center rounded-full bg-[#0d0e11] px-7 text-xs font-semibold tracking-wider text-white uppercase"
          >
            Browse T-Shirts
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-[#dfe2e7] pb-5">
        <span className="font-mono text-[11px] font-medium tracking-[0.2em] text-[#5e6470] uppercase">
          Billing & Online Checkout
        </span>
        <h1 className="mt-1 font-display text-3xl font-bold text-[#0b0c0e]">
          SECURE CHECKOUT
        </h1>
      </div>

        <form
          onSubmit={handlePayNow}
          className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12"
        >
          {/* Left: Delivery Address */}
          <div className="space-y-6 lg:col-span-7">
            <div className="rounded-3xl border border-[#dfe2e7] bg-white p-6">
              <div className="flex items-center gap-2 text-[#0b0c0e]">
                <MapPin className="h-4 w-4" />
                <h2 className="font-display text-lg font-bold">
                  Delivery Address
                </h2>
              </div>

              {addresses.length > 0 && (
                <div className="mt-4 space-y-2.5">
                  {addresses.map((addr) => (
                    <label
                      key={addr.id}
                      className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-colors ${
                        selectedAddressId === addr.id
                          ? "border-[#0b0c0e] bg-[#f6f7f9]"
                          : "border-[#dfe2e7] bg-white"
                      }`}
                    >
                      <input
                        type="radio"
                        name="deliveryAddress"
                        checked={selectedAddressId === addr.id}
                        onChange={() => setSelectedAddressId(addr.id)}
                        className="mt-1 accent-[#0d0e11]"
                      />
                      <div className="text-sm">
                        <p className="font-bold text-[#0b0c0e]">
                          {addr.label} — {addr.recipientName} ({addr.phone})
                        </p>
                        <p className="mt-0.5 text-xs text-[#454a54]">
                          {addr.line1}
                          {addr.line2 ? `, ${addr.line2}` : ""}, {addr.city},{" "}
                          {addr.state} — {addr.pincode}
                        </p>
                      </div>
                    </label>
                  ))}

                  <label
                    className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-4 ${
                      selectedAddressId === "new"
                        ? "border-[#0b0c0e] bg-[#f6f7f9]"
                        : "border-[#dfe2e7] bg-white"
                    }`}
                  >
                    <input
                      type="radio"
                      name="deliveryAddress"
                      checked={selectedAddressId === "new"}
                      onChange={() => setSelectedAddressId("new")}
                      className="accent-[#0d0e11]"
                    />
                    <span className="text-sm font-semibold text-[#0b0c0e]">
                      + Deliver to a New Address
                    </span>
                  </label>
                </div>
              )}

              {selectedAddressId === "new" && (
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    placeholder="Recipient Full Name"
                    value={newAddress.recipientName}
                    onChange={(e) =>
                      setNewAddress({
                        ...newAddress,
                        recipientName: e.target.value,
                      })
                    }
                    className="min-h-[44px] rounded-xl border border-[#d6d9e0] bg-[#f6f7f9] px-3.5 text-sm"
                  />
                  <input
                    type="tel"
                    required
                    placeholder="Mobile Number"
                    value={newAddress.phone}
                    onChange={(e) =>
                      setNewAddress({ ...newAddress, phone: e.target.value })
                    }
                    className="min-h-[44px] rounded-xl border border-[#d6d9e0] bg-[#f6f7f9] px-3.5 text-sm"
                  />
                  <input
                    type="text"
                    required
                    placeholder="House / Flat / Street (Line 1)"
                    value={newAddress.line1}
                    onChange={(e) =>
                      setNewAddress({ ...newAddress, line1: e.target.value })
                    }
                    className="min-h-[44px] rounded-xl border border-[#d6d9e0] bg-[#f6f7f9] px-3.5 text-sm sm:col-span-2"
                  />
                  <input
                    type="text"
                    placeholder="Landmark / Area (Optional)"
                    value={newAddress.line2}
                    onChange={(e) =>
                      setNewAddress({ ...newAddress, line2: e.target.value })
                    }
                    className="min-h-[44px] rounded-xl border border-[#d6d9e0] bg-[#f6f7f9] px-3.5 text-sm sm:col-span-2"
                  />
                  <input
                    type="text"
                    required
                    placeholder="City"
                    value={newAddress.city}
                    onChange={(e) =>
                      setNewAddress({ ...newAddress, city: e.target.value })
                    }
                    className="min-h-[44px] rounded-xl border border-[#d6d9e0] bg-[#f6f7f9] px-3.5 text-sm"
                  />
                  <select
                    value={newAddress.state}
                    onChange={(e) =>
                      setNewAddress({ ...newAddress, state: e.target.value })
                    }
                    className="min-h-[44px] rounded-xl border border-[#d6d9e0] bg-[#f6f7f9] px-3.5 text-sm"
                  >
                    {INDIAN_STATES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    placeholder="6-Digit PIN Code"
                    value={newAddress.pincode}
                    onChange={(e) =>
                      setNewAddress({ ...newAddress, pincode: e.target.value })
                    }
                    className="min-h-[44px] rounded-xl border border-[#d6d9e0] bg-[#f6f7f9] px-3.5 text-sm"
                  />
                </div>
              )}

              <div className="mt-4">
                <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                  Delivery Note (Optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Any instructions for delivery..."
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#d6d9e0] bg-[#f6f7f9] px-3.5 text-sm"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-2xl border border-[#dfe2e7] bg-white p-4 text-xs text-[#454a54]">
              <Mail className="h-5 w-5 shrink-0 text-[#0b0c0e]" />
              <span>
                Your automatic order invoice will be generated and emailed to{" "}
                <strong className="text-[#0b0c0e]">{user.email}</strong> right
                after payment confirmation.
              </span>
            </div>
          </div>

          {/* Right: Order Billing Summary */}
          <div className="lg:col-span-5">
            <div className="sticky top-24 rounded-3xl border border-[#dfe2e7] bg-white p-6">
              <h2 className="font-display text-lg font-bold text-[#0b0c0e]">
                ORDER SUMMARY
              </h2>

              <div className="mt-4 max-h-64 space-y-3 overflow-y-auto border-b border-[#eceef1] pb-4">
                {cartItems.map((item) => (
                  <div
                    key={`${item.productId}-${item.sizeCode}-${item.colourName}`}
                    className="flex items-center gap-3"
                  >
                    <div className="relative h-14 w-12 shrink-0 overflow-hidden rounded-lg bg-[#f1f2f5]">
                      <Image
                        src={item.primaryImage}
                        alt={item.name}
                        fill
                        sizes="48px"
                        className="object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[#0b0c0e]">
                        {item.name}
                      </p>
                      <p className="font-mono text-[11px] text-[#5e6470]">
                        {item.sizeCode} × {item.quantity}
                      </p>
                    </div>
                    <span className="font-mono text-sm font-bold">
                      {formatInr(item.priceInr * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-4 space-y-2.5 border-b border-[#eceef1] pb-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#5e6470]">Subtotal</span>
                  <span>{formatInr(totals.subtotalInr)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5e6470]">
                    Delivery (
                    {isTamilNaduState(activeShippingState)
                      ? "Tamil Nadu"
                      : activeShippingState || "Outside TN"}
                    )
                  </span>
                  <span>{formatInr(totals.shippingInr)}</span>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between">
                <span className="font-semibold text-[#0b0c0e]">
                  Total Payable
                </span>
                <span className="font-display text-2xl font-bold text-[#0b0c0e]">
                  {formatInr(totals.totalInr)}
                </span>
              </div>

              {error && (
                <p className="mt-4 rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={paying}
                className="mt-5 flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[#0d0e11] text-xs font-semibold tracking-[0.14em] text-white uppercase hover:bg-[#262930] disabled:opacity-55"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>
                  {paying
                    ? "Opening Secure Payment..."
                    : `Pay ${formatInr(totals.totalInr)} Securely`}
                </span>
              </button>

              <p className="mt-3 text-center font-mono text-[10px] text-[#5e6470]">
                UPI • Cards • NetBanking • Wallets — 256-Bit Encrypted Payment
              </p>
            </div>
          </div>
        </form>
      </div>
  );
}
