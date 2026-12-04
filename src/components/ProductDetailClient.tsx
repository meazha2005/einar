"use client";

import React, { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  Plus,
  ShieldCheck,
  Truck,
  Zap,
} from "lucide-react";
import type { ProductRecord } from "@/lib/products";
import { formatInr } from "@/lib/format";
import { useStore } from "@/components/StoreProvider";

export function ProductDetailClient({
  product,
  related,
}: {
  product: ProductRecord;
  related: ProductRecord[];
}) {
  const router = useRouter();
  const { addToCart, wishlistIds, toggleWishlist, trackEvent } = useStore();

  const gallery =
    product.gallery.length > 0 ? product.gallery : [product.primaryImage];
  const [activeIndex, setActiveIndex] = useState(0);
  const [interactionTick, setInteractionTick] = useState(0);

  const goToPrevImage = useCallback(() => {
    setActiveIndex((prev) => (prev - 1 + gallery.length) % gallery.length);
    setInteractionTick((t) => t + 1);
  }, [gallery.length]);

  const goToNextImage = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % gallery.length);
    setInteractionTick((t) => t + 1);
  }, [gallery.length]);

  const selectImageIndex = useCallback((idx: number) => {
    setActiveIndex(idx);
    setInteractionTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (gallery.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % gallery.length);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [gallery.length, interactionTick]);

  const firstInStock =
    product.inventory.find((i) => i.stockQty > 0)?.sizeCode ??
    product.sizes[0] ??
    "L";
  const [size, setSize] = useState(firstInStock);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    trackEvent("product_view", {
      productId: product.id,
      pagePath: `/products/${product.slug}`,
    });
  }, [product.id, product.slug, trackEvent]);

  const isSaved = wishlistIds.includes(product.id);
  const invRow = product.inventory.find((i) => i.sizeCode === size);
  const stockCount = invRow?.stockQty ?? 0;

  const handleAdd = async () => {
    setErrorMsg("");
    const res = await addToCart(product, size, qty);
    if (!res.ok) {
      setErrorMsg(res.error || "Could not add to bag.");
      return;
    }
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1400);
  };

  const handleBuyNow = async () => {
    setErrorMsg("");
    const res = await addToCart(product, size, qty);
    if (!res.ok) {
      setErrorMsg(res.error || "Could not proceed.");
      return;
    }
    router.push("/checkout");
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <Link
        href="/shop"
        className="inline-flex items-center gap-2 font-mono text-xs font-medium tracking-wider text-[#5e6470] uppercase hover:text-[#0b0c0e]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to All T-Shirts</span>
      </Link>

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
        {/* Left: Studio Gallery */}
        <div className="lg:col-span-6">
          <div className="relative aspect-[3/4] overflow-hidden rounded-3xl border border-[#dfe2e7] bg-[#eceef1]">
            <div
              className="flex h-full w-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ transform: `translateX(-${activeIndex * 100}%)` }}
            >
              {gallery.map((imgUrl, idx) => (
                <div
                  key={`${imgUrl}-${idx}`}
                  className="relative h-full w-full shrink-0"
                >
                  <Image
                    src={imgUrl}
                    alt={`${product.name} image ${idx + 1}`}
                    fill
                    priority={idx === 0}
                    sizes="(max-width: 1023px) 100vw, 50vw"
                    className="object-cover"
                  />
                </div>
              ))}
            </div>

            {product.badge && (
              <span className="pointer-events-none absolute top-4 left-4 z-10 rounded-full bg-[#0d0e11] px-3 py-1 font-mono text-[11px] font-medium tracking-wider text-white uppercase">
                {product.badge}
              </span>
            )}

            {gallery.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={goToPrevImage}
                  aria-label="Previous image"
                  className="absolute top-1/2 left-3 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[#d6d9e0] bg-white/90 text-[#0b0c0e] shadow-md backdrop-blur-xs transition-all hover:bg-[#0d0e11] hover:text-white active:scale-95 sm:left-4 sm:h-11 sm:w-11"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={goToNextImage}
                  aria-label="Next image"
                  className="absolute top-1/2 right-3 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[#d6d9e0] bg-white/90 text-[#0b0c0e] shadow-md backdrop-blur-xs transition-all hover:bg-[#0d0e11] hover:text-white active:scale-95 sm:right-4 sm:h-11 sm:w-11"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
                <span className="pointer-events-none absolute right-3 bottom-3 z-10 rounded-full bg-[#0d0e11]/75 px-2.5 py-1 font-mono text-[10px] font-medium text-white backdrop-blur-xs sm:right-4 sm:bottom-4">
                  {activeIndex + 1} / {gallery.length}
                </span>
              </>
            )}
          </div>

          {gallery.length > 1 && (
            <div className="mt-3 grid grid-cols-4 gap-2.5">
              {gallery.map((imgUrl, idx) => (
                <button
                  key={`${imgUrl}-thumb-${idx}`}
                  type="button"
                  onClick={() => selectImageIndex(idx)}
                  className={`relative aspect-[3/4] overflow-hidden rounded-xl border transition-all ${
                    activeIndex === idx
                      ? "border-[#0b0c0e] ring-2 ring-[#0b0c0e]/15"
                      : "border-[#dfe2e7] opacity-75 hover:opacity-100"
                  }`}
                >
                  <Image
                    src={imgUrl}
                    alt={`${product.name} thumbnail ${idx + 1}`}
                    fill
                    sizes="120px"
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Product Info & Controls */}
        <div className="flex flex-col justify-between lg:col-span-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[#5e6470] uppercase">
              <span>{product.skuCode}</span>
              <span>•</span>
              <span>{product.collectionName}</span>
              <span>•</span>
              <span>{product.fitType}</span>
            </div>

            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0b0c0e] sm:text-4xl">
              {product.name}
            </h1>
            <p className="mt-1 text-sm text-[#5e6470]">{product.subtitle}</p>

            <div className="mt-4 flex items-baseline gap-3">
              <span className="font-display text-3xl font-bold text-[#0b0c0e]">
                {formatInr(product.priceInr)}
              </span>
              {product.compareAtInr && product.compareAtInr > product.priceInr && (
                <span className="font-mono text-sm text-[#888f9c] line-through">
                  {formatInr(product.compareAtInr)}
                </span>
              )}
              <span className="font-mono text-xs text-[#5e6470]">
                (Inclusive of all taxes)
              </span>
            </div>

            <p className="mt-5 text-sm leading-relaxed text-[#262930] sm:text-base">
              {product.description}
            </p>

            {/* Colour Pill */}
            <div className="mt-6 flex items-center justify-between rounded-2xl border border-[#dfe2e7] bg-white px-4 py-3">
              <div className="flex items-center gap-3">
                <span
                  className="h-5 w-5 rounded-full border border-[#0b0c0e]/25"
                  style={{ backgroundColor: product.swatchHex }}
                />
                <div>
                  <p className="font-mono text-[10px] text-[#5e6470] uppercase">
                    Colour
                  </p>
                  <p className="text-sm font-semibold text-[#0b0c0e]">
                    {product.colourName}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="font-mono text-[10px] text-[#5e6470] uppercase">
                  Fit
                </p>
                <p className="text-sm font-semibold text-[#0b0c0e]">
                  {product.fitType}
                </p>
              </div>
            </div>

            {/* Size Selection with Live Stock */}
            <div className="mt-6">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-mono font-semibold text-[#0b0c0e] uppercase">
                  Select Size
                </span>
                <span
                  className={`font-mono ${
                    stockCount <= 0
                      ? "text-red-600"
                      : stockCount <= 5
                        ? "text-amber-700"
                        : "text-[#5e6470]"
                  }`}
                >
                  {stockCount <= 0
                    ? "Out of Stock"
                    : stockCount <= 5
                      ? `Only ${stockCount} left in stock`
                      : `${stockCount} available`}
                </span>
              </div>

              <div className="grid grid-cols-5 gap-2">
                {product.sizes.map((s) => {
                  const sStock =
                    product.inventory.find((i) => i.sizeCode === s)?.stockQty ??
                    0;
                  const active = size === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      disabled={sStock <= 0}
                      onClick={() => {
                        setSize(s);
                        setQty(1);
                      }}
                      className={`min-h-[46px] rounded-xl font-mono text-sm font-semibold transition-all disabled:opacity-35 ${
                        active
                          ? "bg-[#0d0e11] text-white shadow-sm"
                          : "border border-[#d6d9e0] bg-white text-[#0b0c0e] hover:border-[#0b0c0e]"
                      }`}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quantity & Action Buttons */}
            <div className="mt-6 space-y-3">
              <div className="flex items-center gap-3">
                <div className="inline-flex h-[50px] items-center rounded-xl border border-[#d6d9e0] bg-white px-2">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="h-9 w-9 font-mono text-base font-bold text-[#0b0c0e]"
                  >
                    −
                  </button>
                  <span className="w-8 text-center font-mono text-sm font-bold">
                    {qty}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setQty((q) => Math.min(Math.max(1, stockCount), q + 1))
                    }
                    className="h-9 w-9 font-mono text-base font-bold text-[#0b0c0e]"
                  >
                    +
                  </button>
                </div>

                <button
                  type="button"
                  disabled={stockCount <= 0}
                  onClick={handleAdd}
                  className="flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#0d0e11] px-6 text-xs font-semibold tracking-[0.14em] text-white uppercase transition-colors hover:bg-[#262930] disabled:opacity-45"
                >
                  {added ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span>Added to Bag</span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      <span>Add to Bag</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => toggleWishlist(product)}
                  aria-label="Save to wishlist"
                  className={`flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-xl border transition-colors ${
                    isSaved
                      ? "border-[#0d0e11] bg-[#0d0e11] text-white"
                      : "border-[#d6d9e0] bg-white text-[#0b0c0e] hover:border-[#0b0c0e]"
                  }`}
                >
                  <Heart
                    className={`h-5 w-5 ${isSaved ? "fill-white" : ""}`}
                  />
                </button>
              </div>

              <button
                type="button"
                disabled={stockCount <= 0}
                onClick={handleBuyNow}
                className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl border border-[#0d0e11] bg-white text-xs font-semibold tracking-[0.14em] text-[#0d0e11] uppercase transition-colors hover:bg-[#eceef1] disabled:opacity-45"
              >
                <Zap className="h-4 w-4" />
                <span>Buy Now — Secure Online Payment</span>
              </button>

              {errorMsg && (
                <p className="font-mono text-xs text-red-600">{errorMsg}</p>
              )}
            </div>

            {/* Highlights & Guarantees */}
            <div className="mt-7 rounded-2xl border border-[#dfe2e7] bg-white p-5">
              <p className="font-mono text-xs font-semibold tracking-wider text-[#5e6470] uppercase">
                Product Highlights
              </p>
              <ul className="mt-3 space-y-2">
                {product.highlights.map((h) => (
                  <li
                    key={h}
                    className="flex items-start gap-2.5 text-sm text-[#262930]"
                  >
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0b0c0e]" />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#eceef1] pt-4 text-xs text-[#454a54]">
                <div className="flex items-center gap-2">
                  <Truck className="h-4 w-4 shrink-0 text-[#0b0c0e]" />
                  <span>Delivery ₹70 (TN) • ₹150 (India)</span>
                </div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#0b0c0e]" />
                  <span>Invoice sent to your email</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <div className="mt-16 border-t border-[#dfe2e7] pt-12">
          <h2 className="font-display text-2xl font-bold text-[#0b0c0e]">
            MORE FROM EINAR™
          </h2>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3">
            {related.map((item) => (
              <Link
                key={item.id}
                href={`/products/${item.slug}`}
                className="group overflow-hidden rounded-2xl border border-[#dfe2e7] bg-white transition-shadow hover:shadow-md"
              >
                <div className="relative aspect-[3/4] bg-[#f1f2f5]">
                  <Image
                    src={item.primaryImage}
                    alt={item.name}
                    fill
                    sizes="(max-width: 767px) 50vw, 33vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="flex items-center justify-between p-4">
                  <div className="min-w-0">
                    <p className="truncate font-display text-sm font-bold text-[#0b0c0e]">
                      {item.name}
                    </p>
                    <p className="text-xs text-[#5e6470]">{item.colourName}</p>
                  </div>
                  <span className="font-display text-sm font-bold text-[#0b0c0e]">
                    {formatInr(item.priceInr)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
