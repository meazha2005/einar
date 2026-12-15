"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, Heart, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import type { ProductRecord } from "@/lib/products";
import { formatCategoryDisplayName } from "@/lib/format";
import { useStore } from "@/components/StoreProvider";
import { RevealBlock } from "@/components/RevealBlock";
import { ProductPrice, ProductTagPills } from "@/components/ProductPrice";
import { SizeSelector } from "@/components/SizeSelector";

export function ShopClient({
  initialProducts,
  categoryLabels = {},
}: {
  initialProducts: ProductRecord[];
  categoryLabels?: Record<string, string>;
}) {
  const searchParams = useSearchParams();
  const { addToCart, wishlistIds, toggleWishlist, trackEvent } = useStore();

  const [products, setProducts] = useState<ProductRecord[]>(initialProducts);
  const [liveCategoryOptions, setLiveCategoryOptions] = useState<
    { slug: string; name: string }[] | null
  >(null);
  const [loading, setLoading] = useState(false);

  const urlCategory = searchParams.get("category") || "all";
  const [prevUrlCategory, setPrevUrlCategory] = useState(urlCategory);
  const [category, setCategory] = useState(urlCategory);
  if (urlCategory !== prevUrlCategory) {
    setPrevUrlCategory(urlCategory);
    setCategory(urlCategory);
  }
  const [collection, setCollection] = useState("all");
  const [colour, setColour] = useState("all");
  const [size, setSize] = useState("all");
  const [sort, setSort] = useState("featured");
  const [search, setSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [selectedSizes, setSelectedSizes] = useState<Record<number, string>>({});
  const [justAddedId, setJustAddedId] = useState<number | null>(null);

  const allCategoryOptions = useMemo(() => {
    if (liveCategoryOptions && liveCategoryOptions.length > 0) {
      return liveCategoryOptions;
    }
    const seen = new Set<string>();
    const opts: { slug: string; name: string }[] = [];
    for (const p of initialProducts) {
      const slug = String(p.category || "").trim();
      if (!slug || seen.has(slug)) continue;
      seen.add(slug);
      opts.push({
        slug,
        name: formatCategoryDisplayName(slug, categoryLabels),
      });
    }
    if (category !== "all" && !seen.has(category)) {
      opts.push({
        slug: category,
        name: formatCategoryDisplayName(category, categoryLabels),
      });
    }
    return opts;
  }, [liveCategoryOptions, initialProducts, categoryLabels, category]);
  const allCollections = useMemo(
    () => Array.from(new Set(initialProducts.map((p) => p.collectionName))),
    [initialProducts]
  );
  const allColours = useMemo(
    () => Array.from(new Set(initialProducts.map((p) => p.colourName))),
    [initialProducts]
  );

  const fetchFiltered = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (category !== "all") params.set("category", category);
      if (collection !== "all") params.set("collection", collection);
      if (colour !== "all") params.set("colour", colour);
      if (size !== "all") params.set("size", size);
      if (sort !== "featured") params.set("sort", sort);
      if (search.trim()) params.set("search", search.trim());

      const res = await fetch(`/api/products?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setProducts(data.products || []);
        if (Array.isArray(data.filters?.categoryOptions)) {
          setLiveCategoryOptions(data.filters.categoryOptions);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [category, collection, colour, size, sort, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchFiltered();
      if (search.trim().length >= 2) {
        trackEvent("search", {
          pagePath: "/shop",
          metadata: { query: search.trim() },
        });
      }
    }, 240);
    return () => window.clearTimeout(timer);
  }, [fetchFiltered, search, trackEvent]);

  const resetFilters = () => {
    setCategory("all");
    setCollection("all");
    setColour("all");
    setSize("all");
    setSort("featured");
    setSearch("");
  };

  const getChosenSize = (p: ProductRecord) => {
    if (selectedSizes[p.id]) return selectedSizes[p.id];
    return p.inventory.find((i) => i.stockQty > 0)?.sizeCode ?? p.sizes[0] ?? "L";
  };

  const handleAdd = async (p: ProductRecord) => {
    const s = getChosenSize(p);
    const res = await addToCart(p, s, 1);
    if (!res.ok) return;
    setJustAddedId(p.id);
    window.setTimeout(() => {
      setJustAddedId((c) => (c === p.id ? null : c));
    }, 1200);
  };

  return (
    <div className="mx-auto max-w-7xl px-3 py-8 sm:px-6 sm:py-12 lg:px-8">
      <RevealBlock className="flex flex-col gap-4 border-b border-[#dfe2e7] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="font-mono text-[11px] font-medium tracking-[0.2em] text-[#5e6470] uppercase">
            EINAR™ Storefront
          </span>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0b0c0e] sm:text-4xl">
            ALL T-SHIRTS
          </h1>
          <p className="mt-1.5 text-sm text-[#454a54]">
            Browse all EINAR fits, colours, and heavy cotton collections.
          </p>
        </div>

        {/* Search + Sort + Mobile Filter Toggle */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:w-64 sm:flex-none">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#5e6470]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search t-shirts, colour, SKU..."
              className="min-h-[42px] w-full rounded-full border border-[#d6d9e0] bg-white pr-4 pl-10 text-xs text-[#0b0c0e] placeholder:text-[#888f9c] focus:border-[#0b0c0e] focus:outline-none"
            />
          </div>

          <select
            aria-label="Sort t-shirts"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="min-h-[42px] rounded-full border border-[#d6d9e0] bg-white px-4 text-xs font-medium text-[#0b0c0e] focus:border-[#0b0c0e] focus:outline-none"
          >
            <option value="featured">Featured First</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="newest">Newest Launch</option>
          </select>

          <button
            type="button"
            onClick={() => setFiltersOpen((o) => !o)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#d6d9e0] bg-white px-4 text-xs font-semibold text-[#0b0c0e] lg:hidden"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Filters</span>
          </button>
        </div>
      </RevealBlock>

      {/* Filter Bar */}
      <div
        className={`mt-5 rounded-2xl border border-[#dfe2e7] bg-white p-4 ${
          filtersOpen ? "block" : "hidden lg:block"
        }`}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
          <div>
            <label className="font-mono text-[10px] font-semibold tracking-wider text-[#5e6470] uppercase">
              Category / Fit
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1.5 min-h-[40px] w-full rounded-xl border border-[#d6d9e0] bg-[#f6f7f9] px-3 text-xs font-medium text-[#0b0c0e]"
            >
              <option value="all">All Categories</option>
              {allCategoryOptions.map((cat) => (
                <option key={cat.slug} value={cat.slug}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="font-mono text-[10px] font-semibold tracking-wider text-[#5e6470] uppercase">
              Collection
            </label>
            <select
              value={collection}
              onChange={(e) => setCollection(e.target.value)}
              className="mt-1.5 min-h-[40px] w-full rounded-xl border border-[#d6d9e0] bg-[#f6f7f9] px-3 text-xs font-medium text-[#0b0c0e]"
            >
              <option value="all">All Collections</option>
              {allCollections.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="font-mono text-[10px] font-semibold tracking-wider text-[#5e6470] uppercase">
              Colour
            </label>
            <select
              value={colour}
              onChange={(e) => setColour(e.target.value)}
              className="mt-1.5 min-h-[40px] w-full rounded-xl border border-[#d6d9e0] bg-[#f6f7f9] px-3 text-xs font-medium text-[#0b0c0e]"
            >
              <option value="all">All Colours</option>
              {allColours.map((col) => (
                <option key={col} value={col}>
                  {col}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="font-mono text-[10px] font-semibold tracking-wider text-[#5e6470] uppercase">
              Available Size
            </label>
            <select
              value={size}
              onChange={(e) => setSize(e.target.value)}
              className="mt-1.5 min-h-[40px] w-full rounded-xl border border-[#d6d9e0] bg-[#f6f7f9] px-3 text-xs font-medium text-[#0b0c0e]"
            >
              <option value="all">All Sizes</option>
              {["S", "M", "L", "XL", "XXL"].map((s) => (
                <option key={s} value={s}>
                  Size {s} (In Stock)
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs text-[#5e6470]">
              {loading ? "Updating..." : `${products.length} products`}
            </span>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[#d6d9e0] px-3.5 text-xs font-medium text-[#0b0c0e] hover:bg-[#f2f3f5]"
            >
              <X className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </div>

      {/* Product Grid: 2 Mobile / 3 Tablet / 4 Desktop */}
      {products.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-dashed border-[#cfd3db] bg-white p-12 text-center">
          <p className="font-display text-xl font-bold text-[#0b0c0e]">
            No matching t-shirts found
          </p>
          <p className="mt-2 text-sm text-[#5e6470]">
            Try clearing your search or choosing another size or colour filter.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-5 min-h-[44px] rounded-full bg-[#0d0e11] px-6 text-xs font-semibold tracking-wider text-white uppercase"
          >
            Show All T-Shirts
          </button>
        </div>
      ) : (
        <div className="mt-7 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-6">
          {products.map((product) => {
            const chosenSize = getChosenSize(product);
            const isSaved = wishlistIds.includes(product.id);
            const isAdded = justAddedId === product.id;
            const chosenStock =
              product.inventory.find((i) => i.sizeCode === chosenSize)
                ?.stockQty ?? 0;

            return (
              <article
                key={product.id}
                className="group flex flex-col overflow-hidden rounded-xl border border-[#dfe2e7] bg-white shadow-xs transition-shadow hover:shadow-md sm:rounded-2xl"
              >
                <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#f1f2f5]">
                  <Link
                    href={`/products/${product.slug}`}
                    onClick={() =>
                      trackEvent("product_click", {
                        productId: product.id,
                        pagePath: "/shop",
                      })
                    }
                    className="relative block h-full w-full"
                  >
                    <Image
                      src={product.primaryImage}
                      alt={product.name}
                      fill
                      sizes="(max-width: 767px) 50vw, (max-width: 1023px) 33vw, 25vw"
                      className="object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                    />
                  </Link>

                  <div className="absolute top-2 right-2 left-2 flex items-start justify-between gap-1.5 sm:top-3 sm:right-3 sm:left-3">
                    <ProductTagPills badge={product.badge} />
                    <button
                      type="button"
                      onClick={() => toggleWishlist(product)}
                      aria-label="Toggle wishlist"
                      className={`flex h-7 w-7 items-center justify-center rounded-full border transition-colors sm:h-8 sm:w-8 ${
                        isSaved
                          ? "border-[#0d0e11] bg-[#0d0e11] text-white"
                          : "border-[#d6d9e0] bg-white/92 text-[#0b0c0e]"
                      }`}
                    >
                      <Heart
                        className={`h-3.5 w-3.5 ${isSaved ? "fill-white" : ""}`}
                      />
                    </button>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-2.5 sm:p-4 lg:p-5">
                  <div>
                    <Link
                      href={`/products/${product.slug}`}
                      className="block truncate font-display text-[13px] font-bold text-[#0b0c0e] hover:underline sm:whitespace-normal sm:text-base"
                    >
                      {product.name}
                    </Link>
                    <ProductPrice
                      priceInr={product.priceInr}
                      compareAtInr={product.compareAtInr}
                      variant="card"
                    />
                    <p className="mt-0.5 line-clamp-1 text-[11px] text-[#5e6470] sm:text-xs">
                      {product.collectionName}
                    </p>
                  </div>

                  <div className="mt-3">
                    <SizeSelector
                      sizes={product.sizes}
                      inventory={product.inventory}
                      selectedSize={chosenSize}
                      onSelect={(s) =>
                        setSelectedSizes((prev) => ({
                          ...prev,
                          [product.id]: s,
                        }))
                      }
                      ariaLabel={`Select size for ${product.name}`}
                      variant="card"
                    />

                    <button
                      type="button"
                      disabled={chosenStock <= 0}
                      onClick={() => handleAdd(product)}
                      className="mt-2.5 flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#0d0e11] text-[10px] font-semibold tracking-wider text-white uppercase hover:bg-[#262930] disabled:opacity-45 sm:min-h-[42px] sm:rounded-xl sm:text-xs"
                    >
                      {chosenStock <= 0 ? (
                        <span>Out of Stock</span>
                      ) : isAdded ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Added ({chosenSize})</span>
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" />
                          <span>Add {chosenSize}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
