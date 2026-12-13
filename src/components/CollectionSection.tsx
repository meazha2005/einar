"use client";

import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Check, Eye, Heart, Plus } from "lucide-react";
import type { ProductRecord } from "@/lib/products";
import { formatCategoryDisplayName } from "@/lib/format";
import { RevealBlock } from "./RevealBlock";
import { useMotionSettings } from "./MotionProvider";
import { useStore } from "./StoreProvider";
import { QuickViewModal } from "./QuickViewModal";
import { ProductPrice, ProductTagPills } from "./ProductPrice";
import { SizeSelector } from "./SizeSelector";

interface CollectionSectionProps {
  products: ProductRecord[];
  categoryLabels?: Record<string, string>;
}

export function CollectionSection({
  products,
  categoryLabels = {},
}: CollectionSectionProps) {
  const { motionMode } = useMotionSettings();
  const { addToCart, wishlistIds, toggleWishlist, trackEvent } = useStore();
  const [fetchedProducts, setFetchedProducts] = useState<ProductRecord[] | null>(
    null
  );
  const [fetchedLabels, setFetchedLabels] = useState<
    Record<string, string> | null
  >(null);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedSizes, setSelectedSizes] = useState<Record<number, string>>({});
  const [justAddedId, setJustAddedId] = useState<number | null>(null);
  const [quickViewProduct, setQuickViewProduct] = useState<ProductRecord | null>(
    null
  );

  useEffect(() => {
    let active = true;
    fetch("/api/products?featured=1", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (Array.isArray(data?.products)) {
          setFetchedProducts(data.products);
        }
        if (Array.isArray(data?.filters?.categoryOptions)) {
          const map: Record<string, string> = {};
          for (const opt of data.filters.categoryOptions as {
            slug: string;
            name: string;
          }[]) {
            if (opt.slug && opt.name) {
              map[opt.slug.toLowerCase()] = opt.name;
            }
          }
          setFetchedLabels(map);
        }
      })
      .catch(() => {
        // retain SSR products on transient error
      });
    return () => {
      active = false;
    };
  }, [products]);

  const liveProducts = fetchedProducts ?? products;
  const activeLabels = useMemo(
    () => ({ ...categoryLabels, ...(fetchedLabels ?? {}) }),
    [categoryLabels, fetchedLabels]
  );

  const categoryTabs = useMemo(() => {
    const seen = new Set<string>();
    const tabs: { id: string; label: string }[] = [
      { id: "all", label: "All Tees" },
    ];
    for (const p of liveProducts) {
      const slug = String(p.category || "").trim();
      if (!slug || seen.has(slug)) continue;
      seen.add(slug);
      tabs.push({
        id: slug,
        label: formatCategoryDisplayName(slug, activeLabels),
      });
    }
    return tabs;
  }, [liveProducts, activeLabels]);

  const filteredProducts = useMemo(() => {
    if (selectedCategory === "all") return liveProducts;
    return liveProducts.filter((p) => p.category === selectedCategory);
  }, [liveProducts, selectedCategory]);

  const getChosenSize = (product: ProductRecord) => {
    if (selectedSizes[product.id]) return selectedSizes[product.id];
    const inStock = product.inventory.find((i) => i.stockQty > 0);
    return inStock?.sizeCode ?? product.sizes[0] ?? "L";
  };

  const handleSizeSelect = (productId: number, size: string) => {
    setSelectedSizes((prev) => ({ ...prev, [productId]: size }));
  };

  const handleAdd = async (product: ProductRecord) => {
    const size = getChosenSize(product);
    const res = await addToCart(product, size, 1);
    if (!res.ok) return;
    setJustAddedId(product.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === product.id ? null : curr));
    }, 1300);
  };

  return (
    <>
      <section
        id="collection"
        className="border-b border-[#dfe2e7] bg-[#f6f7f9] py-12 sm:py-18 lg:py-24"
      >
        <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
          {/* Section Header + Category Filter */}
          <RevealBlock className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div>
              <span className="font-mono text-[11px] font-medium tracking-[0.2em] text-[#5e6470] uppercase">
                Our T-Shirts
              </span>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#0b0c0e] sm:text-4xl lg:text-5xl">
                THE EINAR COLLECTION
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#454a54] sm:text-base">
                Clean everyday t-shirts crafted from quality materials across
                versatile colours for every style.
              </p>
            </div>

            <div className="flex flex-col items-start gap-3 md:items-end">
              <div className="no-scrollbar -mx-3 flex items-center gap-1.5 overflow-x-auto px-3 pb-1 sm:mx-0 sm:px-0 md:pb-0">
                {categoryTabs.map((cat) => {
                  const active = selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`relative isolate min-h-[38px] shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium tracking-wide transition-colors sm:min-h-[40px] sm:px-4 sm:py-2 ${
                        active
                          ? "border-[#0d0e11] text-white"
                          : "border-[#d6d9e0] bg-white text-[#262930] hover:border-[#0b0c0e]"
                      }`}
                    >
                      {active && motionMode !== "off" && (
                        <motion.span
                          layoutId="collection-tab-pill"
                          transition={{
                            type: "spring",
                            stiffness: 380,
                            damping: 32,
                          }}
                          className="absolute inset-0 z-0 rounded-full bg-[#0d0e11]"
                        />
                      )}
                      {active && motionMode === "off" && (
                        <span className="absolute inset-0 z-0 rounded-full bg-[#0d0e11]" />
                      )}
                      <span className="relative z-10">{cat.label}</span>
                    </button>
                  );
                })}
              </div>

              <Link
                href="/shop"
                className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold tracking-wider text-[#0b0c0e] uppercase hover:underline"
              >
                <span>Browse All With Filters</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </RevealBlock>

          {/* Responsive Product Grid: 2 cols mobile, 3 cols tablet, 4 cols desktop */}
          <motion.div
            layout={motionMode !== "off"}
            className="mt-7 grid grid-cols-2 gap-3 sm:mt-10 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-6"
          >
            <AnimatePresence mode="popLayout">
              {filteredProducts.map((product, index) => {
                const chosenSize = getChosenSize(product);
                const isAdded = justAddedId === product.id;
                const isSaved = wishlistIds.includes(product.id);
                const chosenStock =
                  product.inventory.find((i) => i.sizeCode === chosenSize)
                    ?.stockQty ?? 0;

                return (
                  <motion.article
                    key={product.id}
                    layout={motionMode !== "off"}
                    initial={
                      motionMode === "off" ? false : { opacity: 0, y: 18 }
                    }
                    animate={{ opacity: 1, y: 0 }}
                    exit={
                      motionMode === "off"
                        ? { opacity: 0 }
                        : { opacity: 0, scale: 0.96 }
                    }
                    transition={{
                      duration: motionMode === "off" ? 0 : 0.45,
                      delay: motionMode === "dynamic" ? index * 0.06 : 0,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="group flex flex-col overflow-hidden rounded-xl border border-[#dfe2e7] bg-white shadow-[0_4px_20px_-14px_rgba(11,12,14,0.16)] transition-shadow duration-300 hover:shadow-[0_18px_36px_-20px_rgba(11,12,14,0.24)] sm:rounded-2xl"
                  >
                    {/* Studio Product Image Frame */}
                    <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#f1f2f5]">
                      <Link
                        href={`/products/${product.slug}`}
                        onClick={() =>
                          trackEvent("product_click", { productId: product.id })
                        }
                        className="relative block h-full w-full"
                      >
                        <Image
                          src={product.primaryImage}
                          alt={`${product.name} in ${product.colourName}`}
                          fill
                          sizes="(max-width: 767px) 50vw, (max-width: 1023px) 33vw, 25vw"
                          className="object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                        />
                      </Link>

                      {/* Manual Admin Tags + Wishlist Heart */}
                      <div className="absolute top-2 right-2 left-2 flex items-start justify-between gap-1.5 sm:top-3 sm:right-3 sm:left-3">
                        <ProductTagPills badge={product.badge} />

                        <button
                          type="button"
                          onClick={() => toggleWishlist(product)}
                          aria-label={
                            isSaved
                              ? `Remove ${product.name} from wishlist`
                              : `Save ${product.name} to wishlist`
                          }
                          className={`flex h-7 w-7 items-center justify-center rounded-full border transition-colors sm:h-8 sm:w-8 ${
                            isSaved
                              ? "border-[#0d0e11] bg-[#0d0e11] text-white"
                              : "border-[#d6d9e0] bg-white/92 text-[#0b0c0e] hover:border-[#0d0e11]"
                          }`}
                        >
                          <Heart
                            className={`h-3.5 w-3.5 ${isSaved ? "fill-white" : ""}`}
                          />
                        </button>
                      </div>

                      {/* Quick View Trigger */}
                      <button
                        type="button"
                        onClick={() => {
                          trackEvent("product_click", { productId: product.id });
                          setQuickViewProduct(product);
                        }}
                        aria-label={`Quick view ${product.name}`}
                        className="absolute right-2 bottom-2 flex h-8 w-8 items-center justify-center rounded-full border border-[#d6d9e0] bg-white/92 text-[#0b0c0e] shadow-xs backdrop-blur-xs transition-all hover:bg-[#0d0e11] hover:text-white sm:right-3 sm:bottom-3 sm:h-auto sm:w-auto sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-[11px] sm:font-medium lg:translate-y-1.5 lg:opacity-0 lg:group-hover:translate-y-0 lg:group-hover:opacity-100"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">View</span>
                      </button>
                    </div>

                    {/* Product Card Body */}
                    <div className="flex flex-1 flex-col justify-between p-2.5 sm:p-4 lg:p-5">
                      <div>
                        <div className="min-w-0">
                          <Link
                            href={`/products/${product.slug}`}
                            onClick={() =>
                              trackEvent("product_click", {
                                productId: product.id,
                              })
                            }
                            className="block truncate font-display text-[13px] font-bold tracking-tight text-[#0b0c0e] hover:underline sm:whitespace-normal sm:text-base"
                          >
                            {product.name}
                          </Link>
                          <ProductPrice
                            priceInr={product.priceInr}
                            compareAtInr={product.compareAtInr}
                            variant="card"
                          />
                          <p className="mt-0.5 line-clamp-1 text-[11px] text-[#5e6470] sm:text-xs">
                            {product.subtitle}
                          </p>
                        </div>

                        {/* Swatch + Fit Metadata */}
                        <div className="mt-2 flex items-center justify-between gap-1 border-y border-[#eceef1] py-1.5 sm:mt-3 sm:py-2.5">
                          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                            <span
                              className="h-3 w-3 shrink-0 rounded-full border border-[#0b0c0e]/20 sm:h-3.5 sm:w-3.5"
                              style={{ backgroundColor: product.swatchHex }}
                            />
                            <span className="truncate text-[10px] font-medium text-[#262930] sm:text-xs">
                              {product.colourName}
                            </span>
                          </div>
                          <span className="hidden shrink-0 font-mono text-[10px] tracking-wider text-[#5e6470] uppercase sm:inline">
                            {product.fitType}
                          </span>
                        </div>
                      </div>

                      {/* Size Picker + Add CTA */}
                      <div className="mt-2.5 sm:mt-3.5">
                        <SizeSelector
                          sizes={product.sizes}
                          inventory={product.inventory}
                          selectedSize={chosenSize}
                          onSelect={(size) => handleSizeSelect(product.id, size)}
                          ariaLabel={`Select size for ${product.name}`}
                          variant="card"
                        />

                        <button
                          type="button"
                          disabled={chosenStock <= 0}
                          onClick={() => handleAdd(product)}
                          className={`mt-2 flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg text-[10px] font-semibold tracking-[0.1em] uppercase transition-all active:scale-[0.99] disabled:opacity-45 sm:mt-3 sm:min-h-[44px] sm:gap-2 sm:rounded-xl sm:text-xs sm:tracking-[0.12em] ${
                            isAdded
                              ? "bg-[#262930] text-white"
                              : "bg-[#0d0e11] text-white hover:bg-[#262930]"
                          }`}
                        >
                          {chosenStock <= 0 ? (
                            <span>Out of Stock</span>
                          ) : isAdded ? (
                            <>
                              <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                              <span>Added ({chosenSize})</span>
                            </>
                          ) : (
                            <>
                              <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                              <span className="sm:hidden">
                                Bag — {chosenSize}
                              </span>
                              <span className="hidden sm:inline">
                                Add to Bag — {chosenSize}
                              </span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </AnimatePresence>
          </motion.div>
        </div>
      </section>

      <QuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
      />
    </>
  );
}
