"use client";

import React, { useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { formatInr, INDIA_SHIPPING_INR, TN_SHIPPING_INR } from "@/lib/format";
import { useMotionSettings } from "./MotionProvider";
import { useStore } from "./StoreProvider";

export function CartDrawer() {
  const { setScrollLocked } = useMotionSettings();
  const {
    cartOpen,
    setCartOpen,
    cartItems,
    updateCartQty,
    removeFromCart,
  } = useStore();

  useEffect(() => {
    setScrollLocked(cartOpen);
  }, [cartOpen, setScrollLocked]);

  useEffect(() => {
    if (!cartOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCartOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cartOpen, setCartOpen]);

  const subtotal = cartItems.reduce(
    (sum, item) => sum + item.priceInr * item.quantity,
    0
  );

  return (
    <AnimatePresence>
      {cartOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Shopping Bag"
          className="fixed inset-0 z-50 flex justify-end"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24 }}
            onClick={() => setCartOpen(false)}
            className="absolute inset-0 bg-[#0b0c0e]/50 backdrop-blur-xs"
          />

          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 32, stiffness: 330 }}
            className="relative z-10 flex h-full w-full max-w-md flex-col bg-[#f6f7f9] shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#dfe2e7] bg-white px-5 py-4">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="h-4 w-4 text-[#0b0c0e]" />
                <span className="font-display text-sm font-bold tracking-[0.14em] text-[#0b0c0e] uppercase">
                  Your Bag
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Close shopping bag"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[#d6d9e0] bg-[#f6f7f9] text-[#0b0c0e] hover:bg-[#e5e7eb]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Delivery Rates Strip */}
            <div className="border-b border-[#dfe2e7] bg-white px-5 py-3">
              <p className="font-mono text-[11px] text-[#454a54]">
                Delivery: {formatInr(TN_SHIPPING_INR)} (Tamil Nadu) •{" "}
                {formatInr(INDIA_SHIPPING_INR)} (Rest of India)
              </p>
            </div>

            {/* Items List */}
            <div className="flex-1 overflow-y-auto p-5">
              {cartItems.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed border-[#cfd3db] bg-white/70 p-6 text-center">
                  <Image
                    src="/brand/einar-emblem-dark.png"
                    alt="EINAR Emblem"
                    width={64}
                    height={46}
                    className="h-10 w-auto opacity-35"
                  />
                  <p className="mt-4 font-display text-base font-semibold text-[#0b0c0e]">
                    Your bag is empty
                  </p>
                  <p className="mt-1 text-xs text-[#5e6470]">
                    Explore our quality-crafted tees and add your size here.
                  </p>
                  <Link
                    href="/shop"
                    onClick={() => setCartOpen(false)}
                    className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#0d0e11] px-5 text-xs font-semibold tracking-wider text-white uppercase"
                  >
                    <span>Browse T-Shirts</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {cartItems.map((item) => (
                    <div
                      key={`${item.productId}-${item.sizeCode}-${item.colourName}`}
                      className="flex gap-3.5 rounded-2xl border border-[#dfe2e7] bg-white p-3.5"
                    >
                      <Link
                        href={`/products/${item.slug}`}
                        onClick={() => setCartOpen(false)}
                        className="relative h-24 w-20 shrink-0 overflow-hidden rounded-xl bg-[#f1f2f5]"
                      >
                        <Image
                          src={item.primaryImage}
                          alt={item.name}
                          fill
                          sizes="80px"
                          className="object-cover"
                        />
                      </Link>

                      <div className="flex min-w-0 flex-1 flex-col justify-between">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <Link
                              href={`/products/${item.slug}`}
                              onClick={() => setCartOpen(false)}
                              className="block truncate font-display text-sm font-bold text-[#0b0c0e] hover:underline"
                            >
                              {item.name}
                            </Link>
                            <p className="font-mono text-[11px] text-[#5e6470]">
                              Size {item.sizeCode} • {item.colourName}
                            </p>
                            {item.availableStock <= 0 ? (
                              <p className="mt-0.5 font-mono text-[10px] font-semibold text-red-600">
                                Out of stock — please remove
                              </p>
                            ) : item.quantity > item.availableStock ? (
                              <p className="mt-0.5 font-mono text-[10px] font-semibold text-amber-700">
                                Only {item.availableStock} left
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
                            aria-label={`Remove ${item.name}`}
                            className="p-1 text-[#888f9c] hover:text-[#0b0c0e]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between">
                          <div className="inline-flex items-center rounded-lg border border-[#dfe2e7] bg-[#f6f7f9]">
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
                              aria-label="Decrease quantity"
                              className="flex h-8 w-8 items-center justify-center text-[#262930] hover:text-[#0b0c0e]"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-7 text-center font-mono text-xs font-semibold text-[#0b0c0e]">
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
                              aria-label="Increase quantity"
                              className="flex h-8 w-8 items-center justify-center text-[#262930] hover:text-[#0b0c0e] disabled:opacity-35"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          <span className="font-display text-sm font-bold text-[#0b0c0e]">
                            {formatInr(item.priceInr * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer Totals & Links */}
            {cartItems.length > 0 && (
              <div className="border-t border-[#dfe2e7] bg-white p-5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#5e6470]">Total</span>
                  <span className="font-display text-lg font-bold text-[#0b0c0e]">
                    {formatInr(subtotal)}
                  </span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  <Link
                    href="/cart"
                    onClick={() => setCartOpen(false)}
                    className="flex min-h-[46px] items-center justify-center rounded-xl border border-[#cfd3db] bg-[#f6f7f9] text-xs font-semibold tracking-[0.12em] text-[#0b0c0e] uppercase hover:bg-[#e5e7eb]"
                  >
                    View Bag
                  </Link>
                  <Link
                    href="/checkout"
                    onClick={() => setCartOpen(false)}
                    className="flex min-h-[46px] items-center justify-center rounded-xl bg-[#0d0e11] text-xs font-semibold tracking-[0.12em] text-white uppercase hover:bg-[#262930]"
                  >
                    Checkout
                  </Link>
                </div>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
