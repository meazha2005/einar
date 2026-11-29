"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useStore } from "@/components/StoreProvider";
import {
  calculateOrderTotals,
  formatInr,
  INDIA_SHIPPING_INR,
  TN_SHIPPING_INR,
} from "@/lib/format";

export default function CartPage() {
  const { cartItems, updateCartQty, removeFromCart, clearCart } = useStore();
  const [deliveryRegion, setDeliveryRegion] = useState<"tn" | "other">("tn");

  const subtotal = cartItems.reduce(
    (sum, item) => sum + item.priceInr * item.quantity,
    0
  );
  const totals = calculateOrderTotals(
    subtotal,
    deliveryRegion === "tn" ? "Tamil Nadu" : "Other State"
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#dfe2e7] pb-6">
        <div>
          <span className="font-mono text-[11px] font-medium tracking-[0.2em] text-[#5e6470] uppercase">
            EINAR™ Bag
          </span>
          <h1 className="mt-1 font-display text-3xl font-bold text-[#0b0c0e]">
            YOUR SHOPPING BAG
          </h1>
        </div>

        {cartItems.length > 0 && (
          <button
            type="button"
            onClick={clearCart}
            className="text-xs font-semibold text-[#5e6470] hover:text-[#0b0c0e]"
          >
            Clear All Items
          </button>
        )}
      </div>

      {cartItems.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-dashed border-[#cfd3db] bg-white p-12 text-center">
          <ShoppingBag className="mx-auto h-10 w-10 text-[#888f9c]" />
          <h2 className="mt-4 font-display text-xl font-bold text-[#0b0c0e]">
            Your shopping bag is empty
          </h2>
          <p className="mt-2 text-sm text-[#5e6470]">
            Add our 320 GSM pure cotton t-shirts to get started.
          </p>
          <Link
            href="/shop"
            className="mt-6 inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#0d0e11] px-7 text-xs font-semibold tracking-wider text-white uppercase"
          >
            <span>Browse T-Shirts</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <div className="rounded-2xl border border-[#dfe2e7] bg-white p-4">
              <p className="font-mono text-xs text-[#262930]">
                Delivery Charge: {formatInr(TN_SHIPPING_INR)} across Tamil Nadu
                • {formatInr(INDIA_SHIPPING_INR)} for all other Indian states
              </p>
            </div>

            {cartItems.map((item) => (
              <div
                key={`${item.productId}-${item.sizeCode}-${item.colourName}`}
                className="flex gap-4 rounded-2xl border border-[#dfe2e7] bg-white p-4"
              >
                <Link
                  href={`/products/${item.slug}`}
                  className="relative h-28 w-24 shrink-0 overflow-hidden rounded-xl bg-[#f1f2f5]"
                >
                  <Image
                    src={item.primaryImage}
                    alt={item.name}
                    fill
                    sizes="96px"
                    className="object-cover"
                  />
                </Link>

                <div className="flex flex-1 flex-col justify-between">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link
                        href={`/products/${item.slug}`}
                        className="font-display text-base font-bold text-[#0b0c0e] hover:underline"
                      >
                        {item.name}
                      </Link>
                      <p className="mt-0.5 font-mono text-xs text-[#5e6470]">
                        Size {item.sizeCode} • {item.colourName} • {item.gsm} GSM
                      </p>
                      {item.availableStock <= 0 ? (
                        <p className="mt-0.5 font-mono text-[11px] font-semibold text-red-600">
                          Out of stock — please remove before checkout
                        </p>
                      ) : item.quantity > item.availableStock ? (
                        <p className="mt-0.5 font-mono text-[11px] font-semibold text-amber-700">
                          Only {item.availableStock} left in stock
                        </p>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        removeFromCart(
                          item.productId,
                          item.sizeCode,
                          item.colourName
                        )
                      }
                      aria-label="Remove item"
                      className="p-1.5 text-[#888f9c] hover:text-[#0b0c0e]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <div className="inline-flex items-center rounded-xl border border-[#dfe2e7] bg-[#f6f7f9]">
                      <button
                        type="button"
                        onClick={() =>
                          updateCartQty(
                            item.productId,
                            item.sizeCode,
                            item.colourName,
                            -1
                          )
                        }
                        className="flex h-9 w-9 items-center justify-center"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-8 text-center font-mono text-xs font-bold">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        disabled={item.quantity >= item.availableStock}
                        onClick={() =>
                          updateCartQty(
                            item.productId,
                            item.sizeCode,
                            item.colourName,
                            1
                          )
                        }
                        className="flex h-9 w-9 items-center justify-center disabled:opacity-35"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <span className="font-display text-base font-bold text-[#0b0c0e]">
                      {formatInr(item.priceInr * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Summary */}
          <div className="lg:col-span-4">
            <div className="sticky top-24 rounded-3xl border border-[#dfe2e7] bg-white p-6">
              <h2 className="font-display text-lg font-bold text-[#0b0c0e]">
                BILL SUMMARY
              </h2>
              <div className="mt-4 space-y-3 border-b border-[#eceef1] pb-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#5e6470]">Items Total</span>
                  <span className="font-semibold">
                    {formatInr(totals.subtotalInr)}
                  </span>
                </div>

                <div>
                  <label
                    htmlFor="cart-delivery-region"
                    className="block font-mono text-[10px] font-semibold text-[#5e6470] uppercase"
                  >
                    Delivery Location
                  </label>
                  <select
                    id="cart-delivery-region"
                    value={deliveryRegion}
                    onChange={(e) =>
                      setDeliveryRegion(e.target.value as "tn" | "other")
                    }
                    className="mt-1 min-h-[38px] w-full rounded-xl border border-[#d6d9e0] bg-[#f9fafb] px-3 text-xs font-medium text-[#0b0c0e]"
                  >
                    <option value="tn">Tamil Nadu (₹70)</option>
                    <option value="other">Other Indian States (₹150)</option>
                  </select>
                </div>

                <div className="flex justify-between">
                  <span className="text-[#5e6470]">Delivery Charge</span>
                  <span className="font-medium">
                    {formatInr(totals.shippingInr)}
                  </span>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between">
                <span className="font-semibold text-[#0b0c0e]">Total Payable</span>
                <span className="font-display text-2xl font-bold text-[#0b0c0e]">
                  {formatInr(totals.totalInr)}
                </span>
              </div>

              <Link
                href="/checkout"
                className="mt-6 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0d0e11] text-xs font-semibold tracking-wider text-white uppercase hover:bg-[#262930]"
              >
                <span>Proceed to Checkout</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
