"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { Loader2, Pencil, Plus, Tag, Trash2, Upload, X } from "lucide-react";
import type { ProductRecord } from "@/lib/products";
import type { ProductCategoryRecord } from "@/lib/categories";
import {
  formatCategoryDisplayName,
  formatInr,
  getProductDiscount,
  normalizeProductTags,
  parseProductTags,
} from "@/lib/format";
import { useStore } from "@/components/StoreProvider";

const DEFAULT_SIZES = ["S", "M", "L", "XL", "XXL"];

const PRESET_PRODUCT_TAGS = [
  "Limited Edition",
  "Most Purchased",
  "Bestseller",
  "New Drop",
  "Back in Stock",
];

const AVAILABLE_IMAGES = [
  "/images/tee-obsidian-front.jpg",
  "/images/tee-chalk-front.jpg",
  "/images/tee-carbon-back.jpg",
  "/images/tee-ash-front.jpg",
  "/images/hero-warrior-tee.jpg",
  "/images/hero-chalk-editorial.jpg",
  "/images/lookbook-warrior-stance.jpg",
  "/images/craft-fabric-detail.jpg",
];

interface FormState {
  id?: number;
  slug: string;
  skuCode: string;
  name: string;
  subtitle: string;
  description: string;
  category: string;
  collectionName: string;
  fitType: string;
  gsm: number;
  colourName: string;
  swatchHex: string;
  priceInr: number;
  compareAtInr: string;
  badge: string;
  primaryImage: string;
  galleryText: string;
  highlightsText: string;
  sizes: string[];
  stockBySize: Record<string, number>;
  isFeatured: boolean;
  isActive: boolean;
}

const EMPTY_FORM: FormState = {
  slug: "",
  skuCode: "",
  name: "",
  subtitle: "",
  description: "",
  category: "oversized",
  collectionName: "Monolith Drop 01",
  fitType: "Oversized",
  gsm: 320,
  colourName: "Jet Black",
  swatchHex: "#111215",
  priceInr: 2499,
  compareAtInr: "2999",
  badge: "",
  primaryImage: "/images/tee-obsidian-front.jpg",
  galleryText: "/images/tee-obsidian-front.jpg",
  highlightsText: "Premium quality materials\nSoft bio-washed finish\nDouble-stitched seams",
  sizes: [...DEFAULT_SIZES],
  stockBySize: { S: 15, M: 20, L: 20, XL: 15, XXL: 10 },
  isFeatured: true,
  isActive: true,
};

interface UploadedMediaOption {
  id: number;
  originalName: string;
  fileUrl: string;
}

function getNextSkuCode(products: ProductRecord[]): string {
  let maxNum = 0;
  for (const product of products) {
    const match = String(product.skuCode || "")
      .trim()
      .toUpperCase()
      .match(/^EN-(\d+)$/);
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (!Number.isNaN(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }
  if (maxNum === 0) {
    maxNum = products.length;
  }
  return `EN-${String(maxNum + 1).padStart(2, "0")}`;
}

function normalizeHexForPicker(hex: string): string {
  const trimmed = hex.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return "#111215";
}

export default function AdminProductsPage() {
  const { user, authLoading } = useStore();
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [categories, setCategories] = useState<ProductCategoryRecord[]>([]);
  const [uploadedMedia, setUploadedMedia] = useState<UploadedMediaOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [showManageCategories, setShowManageCategories] = useState(false);
  const [showInlineNewCat, setShowInlineNewCat] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [savingCategory, setSavingCategory] = useState(false);
  const [catError, setCatError] = useState("");
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  const categoryLabelMap = React.useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of categories) {
      map[c.slug.toLowerCase()] = c.name;
    }
    return map;
  }, [categories]);

  const activeFormTags = parseProductTags(form.badge);
  const parsedFormCompareAt = form.compareAtInr.trim()
    ? Number(form.compareAtInr.trim())
    : null;
  const formDiscount = getProductDiscount(form.priceInr, parsedFormCompareAt);
  const hasInvalidDiscountPrice =
    parsedFormCompareAt !== null &&
    Number.isFinite(parsedFormCompareAt) &&
    parsedFormCompareAt > 0 &&
    parsedFormCompareAt < Number(form.priceInr || 0);

  const togglePresetTag = (tag: string) => {
    const existing = parseProductTags(form.badge);
    const exists = existing.some(
      (item) => item.toLowerCase() === tag.toLowerCase()
    );
    const nextTags = exists
      ? existing.filter((item) => item.toLowerCase() !== tag.toLowerCase())
      : [...existing, tag];
    setForm((prev) => ({ ...prev, badge: nextTags.join(", ") }));
  };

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
      fetch("/api/admin/upload?category=product", { cache: "no-store" }).then(
        (res) => (res.ok ? res.json() : null)
      ),
    ])
      .then(([prodData, catData, mediaData]) => {
        if (!active) return;
        if (prodData) setProducts(prodData.products || []);
        if (catData) setCategories(catData.categories || []);
        if (mediaData) setUploadedMedia(mediaData.files || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, user]);

  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: "primary" | "gallery"
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setErr("");
    setUploadingImage(true);
    try {
      const fd = new FormData();
      fd.append("category", "product");
      fd.append("file", file);

      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data?.media?.fileUrl) {
        setErr(data?.error || "Could not upload image.");
        return;
      }
      const url: string = data.media.fileUrl;
      setUploadedMedia((prev) => [data.media, ...prev]);
      setForm((prev) => {
        const existing = prev.galleryText
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean);
        if (target === "primary") {
          const merged = [url, ...existing.filter((x) => x !== url)];
          return {
            ...prev,
            primaryImage: url,
            galleryText: merged.join("\n"),
          };
        }
        const merged = existing.includes(url) ? existing : [...existing, url];
        return {
          ...prev,
          galleryText: merged.join("\n"),
        };
      });
    } catch {
      setErr("Network error while uploading image.");
    } finally {
      setUploadingImage(false);
    }
  };

  const openCreate = () => {
    setErr("");
    setCatError("");
    setShowInlineNewCat(false);
    const defaultCat = categories[0];
    setForm({
      ...EMPTY_FORM,
      category: defaultCat?.slug || EMPTY_FORM.category,
      fitType: defaultCat?.name || EMPTY_FORM.fitType,
      skuCode: getNextSkuCode(products),
    });
    setModalOpen(true);
  };

  const syncFitTypeForCategory = (
    currentFit: string,
    prevSlug: string,
    nextSlug: string,
    nextLabelOverride?: string,
    labelMapOverride?: Record<string, string>
  ) => {
    const map = labelMapOverride ?? categoryLabelMap;
    const prevLabel = formatCategoryDisplayName(prevSlug, map);
    const nextLabel =
      nextLabelOverride || formatCategoryDisplayName(nextSlug, map);
    const trimmedFit = currentFit.trim();
    if (
      !trimmedFit ||
      trimmedFit.toLowerCase() === prevLabel.toLowerCase() ||
      trimmedFit.toLowerCase() === "relaxed boxy"
    ) {
      return nextLabel;
    }
    return currentFit;
  };

  const openEdit = (p: ProductRecord) => {
    setErr("");
    setCatError("");
    setShowInlineNewCat(false);
    const stockMap: Record<string, number> = {};
    for (const s of p.sizes) {
      stockMap[s] = p.inventory.find((i) => i.sizeCode === s)?.stockQty ?? 0;
    }
    setForm({
      id: p.id,
      slug: p.slug,
      skuCode: p.skuCode,
      name: p.name,
      subtitle: p.subtitle,
      description: p.description,
      category: p.category,
      collectionName: p.collectionName,
      fitType: p.fitType,
      gsm: p.gsm,
      colourName: p.colourName,
      swatchHex: p.swatchHex,
      priceInr: p.priceInr,
      compareAtInr: p.compareAtInr ? String(p.compareAtInr) : "",
      badge: p.badge || "",
      primaryImage: p.primaryImage,
      galleryText: p.gallery.join("\n"),
      highlightsText: p.highlights.join("\n"),
      sizes: p.sizes,
      stockBySize: stockMap,
      isFeatured: p.isFeatured,
      isActive: p.isActive,
    });
    setModalOpen(true);
  };

  const handleAddCategory = async (selectInModal: boolean) => {
    const cleaned = newCategoryName.trim();
    setCatError("");
    if (cleaned.length < 2) {
      setCatError("Category name must be at least 2 characters.");
      return;
    }

    setSavingCategory(true);
    try {
      const res = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: cleaned }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCatError(data?.error || "Could not create category.");
        return;
      }

      const nextCategories: ProductCategoryRecord[] = Array.isArray(
        data.categories
      )
        ? data.categories
        : categories;
      if (Array.isArray(data.categories)) {
        setCategories(nextCategories);
      }
      if (selectInModal && data.category?.slug) {
        const nextMap: Record<string, string> = {};
        for (const c of nextCategories) {
          nextMap[c.slug.toLowerCase()] = c.name;
        }
        setForm((prev) => ({
          ...prev,
          category: data.category.slug,
          fitType: syncFitTypeForCategory(
            prev.fitType,
            prev.category,
            data.category.slug,
            data.category.name,
            nextMap
          ),
        }));
        setShowInlineNewCat(false);
      }
      setNewCategoryName("");
      setMsg(
        data.alreadyExists
          ? `Category "${data.category?.name || cleaned}" selected.`
          : `Category "${data.category?.name || cleaned}" added.`
      );
    } catch {
      setCatError("Network error while creating category.");
    } finally {
      setSavingCategory(false);
    }
  };

  const handleDeleteCategory = async (cat: ProductCategoryRecord) => {
    setCatError("");
    setMsg("");
    try {
      const res = await fetch(`/api/admin/categories/${cat.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setCatError(data?.error || "Could not delete category.");
        return;
      }
      setCategories(data.categories || []);
      setMsg(`Category "${cat.name}" removed.`);
    } catch {
      setCatError("Network error while removing category.");
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");

    const originalPriceVal = form.compareAtInr.trim()
      ? Number(form.compareAtInr.trim())
      : null;
    if (
      originalPriceVal !== null &&
      (!Number.isFinite(originalPriceVal) || originalPriceVal < 100)
    ) {
      setErr("Original price must be at least ₹100 (or leave blank).");
      return;
    }
    if (
      originalPriceVal !== null &&
      originalPriceVal < Number(form.priceInr || 0)
    ) {
      setErr("Original price must be greater than or equal to offer price.");
      return;
    }

    setSaving(true);
    try {
      const gallery = form.galleryText
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      const highlights = form.highlightsText
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);

      const payload = {
        slug: form.slug.trim(),
        skuCode: form.skuCode.trim(),
        name: form.name.trim(),
        subtitle: form.subtitle.trim(),
        description: form.description.trim(),
        category: form.category.trim(),
        collectionName: form.collectionName.trim(),
        fitType: form.fitType.trim(),
        gsm: Number(form.gsm),
        colourName: form.colourName.trim(),
        swatchHex: form.swatchHex.trim(),
        priceInr: Number(form.priceInr),
        compareAtInr: originalPriceVal,
        badge: normalizeProductTags(form.badge),
        primaryImage: form.primaryImage.trim(),
        gallery: gallery.length > 0 ? gallery : [form.primaryImage.trim()],
        highlights,
        sizes: form.sizes,
        stockBySize: form.stockBySize,
        isFeatured: form.isFeatured,
        isActive: form.isActive,
      };

      const url = form.id
        ? `/api/admin/products/${form.id}`
        : "/api/admin/products";
      const method = form.id ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Could not save product.");
        return;
      }
      setProducts(data.products || []);
      setModalOpen(false);
      setMsg(form.id ? "Product updated." : "New product created.");
      fetch("/api/admin/categories", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((c) => {
          if (Array.isArray(c?.categories)) setCategories(c.categories);
        })
        .catch(() => {});
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p: ProductRecord) => {
    if (!window.confirm(`Delete or archive "${p.name}"?`)) return;
    const res = await fetch(`/api/admin/products/${p.id}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (res.ok) {
      setProducts(data.products || []);
      setMsg(data.message || "Product removed.");
      fetch("/api/admin/categories", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((c) => {
          if (Array.isArray(c?.categories)) setCategories(c.categories);
        })
        .catch(() => {});
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="font-mono text-[11px] font-medium tracking-[0.2em] text-[#5e6470] uppercase">
            Catalog Management
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#0b0c0e] sm:text-3xl">
            PRODUCTS ({products.length})
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setCatError("");
              setShowManageCategories((v) => !v);
            }}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#d6d9e0] bg-white px-4 text-xs font-semibold tracking-wider text-[#0b0c0e] uppercase hover:border-[#0b0c0e]"
          >
            <span>Categories ({categories.length})</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#0d0e11] px-5 text-xs font-semibold tracking-wider text-white uppercase"
          >
            <Plus className="h-4 w-4" />
            <span>Add New T-Shirt</span>
          </button>
        </div>
      </div>

      {showManageCategories && (
        <div className="rounded-3xl border border-[#dfe2e7] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eceef1] pb-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#0b0c0e]">
                Manage Product Categories
              </h2>
              <p className="text-xs text-[#5e6470]">
                Add custom categories and select them for any t-shirt.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowManageCategories(false)}
              className="rounded-full border border-[#d6d9e0] px-3 py-1 font-mono text-[10px] font-semibold text-[#5e6470] uppercase hover:text-[#0b0c0e]"
            >
              Close
            </button>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <input
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddCategory(false);
                }
              }}
              placeholder="New category name (e.g. Oversized, Polo, Hoodies)"
              maxLength={60}
              className="min-h-[40px] flex-1 rounded-xl border border-[#d6d9e0] px-3.5 text-sm sm:max-w-sm"
            />
            <button
              type="button"
              disabled={savingCategory}
              onClick={() => handleAddCategory(false)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#0d0e11] px-4 text-xs font-semibold text-white uppercase disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{savingCategory ? "Adding..." : "Add Category"}</span>
            </button>
          </div>

          {catError && (
            <p className="mt-2 text-xs font-medium text-red-600">{catError}</p>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            {categories.map((cat) => (
              <div
                key={cat.slug}
                className="inline-flex items-center gap-2 rounded-full border border-[#dfe2e7] bg-[#f8f9fb] px-3 py-1.5 text-xs"
              >
                <span className="font-semibold text-[#0b0c0e]">{cat.name}</span>
                <span className="font-mono text-[10px] text-[#5e6470]">
                  ({cat.productCount})
                </span>
                {cat.id > 0 && cat.productCount === 0 && (
                  <button
                    type="button"
                    onClick={() => handleDeleteCategory(cat)}
                    aria-label={`Delete category ${cat.name}`}
                    className="ml-0.5 text-[#888f9c] hover:text-red-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {msg && (
        <div className="rounded-2xl border border-[#dfe2e7] bg-white px-4 py-3 font-mono text-xs text-[#0b0c0e]">
          {msg}
        </div>
      )}

      {loading ? (
        <div className="h-64 animate-pulse rounded-3xl bg-[#eceef1]" />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {products.map((p) => {
            const discount = getProductDiscount(p.priceInr, p.compareAtInr);
            const productTags = parseProductTags(p.badge);
            return (
              <div
                key={p.id}
                className="flex flex-col justify-between rounded-3xl border border-[#dfe2e7] bg-white p-4"
              >
                <div className="flex gap-4">
                  <div className="relative h-28 w-22 shrink-0 overflow-hidden rounded-xl bg-[#f1f2f5]">
                    <Image
                      src={p.primaryImage}
                      alt={p.name}
                      fill
                      sizes="90px"
                      className="object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[10px] font-bold text-[#5e6470]">
                        {p.skuCode}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[9px] font-semibold uppercase ${
                          p.isActive
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-zinc-200 text-zinc-700"
                        }`}
                      >
                        {p.isActive ? "Active" : "Hidden"}
                      </span>
                      {productTags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full bg-[#0d0e11] px-2 py-0.5 font-mono text-[9px] font-semibold text-white uppercase"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                    <h2 className="mt-1 truncate font-display text-base font-bold text-[#0b0c0e]">
                      {p.name}
                    </h2>
                    <p className="text-xs text-[#5e6470]">
                      {(() => {
                        const catLabel = formatCategoryDisplayName(
                          p.category,
                          categoryLabelMap
                        );
                        return p.fitType &&
                          p.fitType.trim().toLowerCase() !==
                            catLabel.toLowerCase()
                          ? `${catLabel} • ${p.colourName} • ${p.fitType}`
                          : `${catLabel} • ${p.colourName}`;
                      })()}
                    </p>
                    <div className="mt-2 flex flex-wrap items-baseline gap-2">
                      <span className="font-display text-base font-bold text-[#0b0c0e]">
                        {formatInr(p.priceInr)}
                      </span>
                      {discount.hasDiscount && discount.originalPriceInr && (
                        <>
                          <span className="font-mono text-xs text-[#888f9c] line-through">
                            {formatInr(discount.originalPriceInr)}
                          </span>
                          <span className="rounded-full bg-[#ff4d00]/10 px-2 py-0.5 font-mono text-[10px] font-bold text-[#ff4d00] uppercase">
                            {discount.discountPercent}% OFF
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[#eceef1] pt-3">
                  {p.inventory.map((inv) => (
                    <span
                      key={inv.id}
                      className={`rounded-md px-2 py-1 font-mono text-[10px] ${
                        inv.stockQty === 0
                          ? "bg-red-50 text-red-700"
                          : inv.stockQty <= inv.lowStockThreshold
                            ? "bg-amber-50 text-amber-800"
                            : "bg-[#f2f3f5] text-[#262930]"
                      }`}
                    >
                      {inv.sizeCode}: {inv.stockQty}
                    </span>
                  ))}
                </div>

                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(p)}
                    className="flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#d6d9e0] text-xs font-semibold text-[#0b0c0e] hover:border-[#0b0c0e]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Edit & Stock</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(p)}
                    aria-label="Delete product"
                    className="flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-[#d6d9e0] text-[#5e6470] hover:border-red-500 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Product Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setModalOpen(false)}
            className="absolute inset-0 bg-[#0b0c0e]/50"
          />
          <div className="relative z-10 max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#eceef1] pb-4">
              <h2 className="font-display text-xl font-bold">
                {form.id ? "Edit Product" : "Add New T-Shirt"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#dfe2e7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                    Product Name
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForm((f) => ({
                        ...f,
                        name: val,
                        slug: f.id
                          ? f.slug
                          : val
                              .toLowerCase()
                              .replace(/[^a-z0-9]+/g, "-")
                              .replace(/^-|-$/g, ""),
                      }));
                    }}
                    className="mt-1 min-h-[40px] w-full rounded-xl border border-[#d6d9e0] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                    URL Slug
                  </label>
                  <input
                    type="text"
                    required
                    value={form.slug}
                    onChange={(e) => setForm({ ...form, slug: e.target.value })}
                    className="mt-1 min-h-[40px] w-full rounded-xl border border-[#d6d9e0] px-3 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                    SKU Code
                  </label>
                  <input
                    type="text"
                    required
                    value={form.skuCode}
                    onChange={(e) =>
                      setForm({ ...form, skuCode: e.target.value })
                    }
                    className="mt-1 min-h-[40px] w-full rounded-xl border border-[#d6d9e0] px-3 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                    Subtitle
                  </label>
                  <input
                    type="text"
                    required
                    value={form.subtitle}
                    onChange={(e) =>
                      setForm({ ...form, subtitle: e.target.value })
                    }
                    className="mt-1 min-h-[40px] w-full rounded-xl border border-[#d6d9e0] px-3 text-sm"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                      Category
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setCatError("");
                        setShowInlineNewCat((v) => !v);
                      }}
                      className="font-mono text-[10px] font-semibold text-[#0b0c0e] underline hover:opacity-75"
                    >
                      {showInlineNewCat ? "Cancel New" : "+ Add Category"}
                    </button>
                  </div>
                  <select
                    value={form.category}
                    onChange={(e) => {
                      const nextSlug = e.target.value;
                      setForm((prev) => ({
                        ...prev,
                        category: nextSlug,
                        fitType: syncFitTypeForCategory(
                          prev.fitType,
                          prev.category,
                          nextSlug
                        ),
                      }));
                    }}
                    className="mt-1 min-h-[40px] w-full rounded-xl border border-[#d6d9e0] px-3 text-sm"
                  >
                    {categories.map((cat) => (
                      <option key={cat.slug} value={cat.slug}>
                        {cat.name}
                      </option>
                    ))}
                    {form.category &&
                      !categories.some(
                        (c) =>
                          c.slug.toLowerCase() === form.category.toLowerCase()
                      ) && (
                        <option value={form.category}>
                          {formatCategoryDisplayName(
                            form.category,
                            categoryLabelMap
                          )}
                        </option>
                      )}
                  </select>
                  {showInlineNewCat && (
                    <div className="mt-2 rounded-xl border border-[#dfe2e7] bg-[#f8f9fb] p-2.5">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={newCategoryName}
                          onChange={(e) => setNewCategoryName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddCategory(true);
                            }
                          }}
                          placeholder="Type new category name..."
                          maxLength={60}
                          className="min-h-[36px] flex-1 rounded-lg border border-[#d6d9e0] bg-white px-2.5 text-xs"
                        />
                        <button
                          type="button"
                          disabled={savingCategory}
                          onClick={() => handleAddCategory(true)}
                          className="min-h-[36px] shrink-0 rounded-lg bg-[#0d0e11] px-3 font-mono text-[10px] font-semibold text-white uppercase disabled:opacity-50"
                        >
                          {savingCategory ? "..." : "Add & Select"}
                        </button>
                      </div>
                      {catError && (
                        <p className="mt-1.5 text-[11px] font-medium text-red-600">
                          {catError}
                        </p>
                      )}
                    </div>
                  )}
                </div>
                <div>
                  <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                    Collection Name
                  </label>
                  <input
                    type="text"
                    required
                    value={form.collectionName}
                    onChange={(e) =>
                      setForm({ ...form, collectionName: e.target.value })
                    }
                    className="mt-1 min-h-[40px] w-full rounded-xl border border-[#d6d9e0] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                    Fit Type (Shown on Product Page)
                  </label>
                  <input
                    type="text"
                    required
                    value={form.fitType}
                    onChange={(e) =>
                      setForm({ ...form, fitType: e.target.value })
                    }
                    placeholder="e.g. Oversized, Relaxed Boxy"
                    className="mt-1 min-h-[40px] w-full rounded-xl border border-[#d6d9e0] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                    Colour Name
                  </label>
                  <input
                    type="text"
                    required
                    value={form.colourName}
                    onChange={(e) =>
                      setForm({ ...form, colourName: e.target.value })
                    }
                    className="mt-1 min-h-[40px] w-full rounded-xl border border-[#d6d9e0] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                    Swatch Hex
                  </label>
                  <div className="mt-1 flex items-center gap-2">
                    <input
                      type="color"
                      aria-label="Pick swatch colour"
                      value={normalizeHexForPicker(form.swatchHex)}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          swatchHex: e.target.value.toUpperCase(),
                        })
                      }
                      className="h-[40px] w-11 shrink-0 cursor-pointer rounded-xl border border-[#d6d9e0] bg-white p-1"
                    />
                    <input
                      type="text"
                      required
                      value={form.swatchHex}
                      onChange={(e) =>
                        setForm({ ...form, swatchHex: e.target.value })
                      }
                      placeholder="#111215"
                      className="min-h-[40px] w-full rounded-xl border border-[#d6d9e0] px-3 font-mono text-xs uppercase"
                    />
                  </div>
                </div>
                <div>
                  <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                    Original Price (₹ MRP)
                  </label>
                  <input
                    type="number"
                    min={100}
                    max={100000}
                    value={form.compareAtInr}
                    onChange={(e) =>
                      setForm({ ...form, compareAtInr: e.target.value })
                    }
                    placeholder="e.g. 2999"
                    className="mt-1 min-h-[40px] w-full rounded-xl border border-[#d6d9e0] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                    Offer Price (₹ Selling)
                  </label>
                  <input
                    type="number"
                    required
                    min={100}
                    max={100000}
                    value={form.priceInr}
                    onChange={(e) =>
                      setForm({ ...form, priceInr: Number(e.target.value) })
                    }
                    className="mt-1 min-h-[40px] w-full rounded-xl border border-[#d6d9e0] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                    GSM Weight
                  </label>
                  <input
                    type="number"
                    required
                    value={form.gsm}
                    onChange={(e) =>
                      setForm({ ...form, gsm: Number(e.target.value) })
                    }
                    className="mt-1 min-h-[40px] w-full rounded-xl border border-[#d6d9e0] px-3 text-sm"
                  />
                </div>
              </div>

              <div
                className={`rounded-2xl border px-3.5 py-2.5 text-xs ${
                  hasInvalidDiscountPrice
                    ? "border-red-200 bg-red-50 text-red-700"
                    : formDiscount.hasDiscount
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-[#dfe2e7] bg-[#f8f9fb] text-[#5e6470]"
                }`}
              >
                {hasInvalidDiscountPrice ? (
                  <span>
                    Original price ({formatInr(parsedFormCompareAt || 0)}) must be
                    greater than or equal to Offer price ({formatInr(form.priceInr)}).
                  </span>
                ) : formDiscount.hasDiscount && formDiscount.originalPriceInr ? (
                  <span className="font-medium">
                    Website Preview:{" "}
                    <strong>{formatInr(formDiscount.offerPriceInr)}</strong>{" "}
                    <span className="line-through opacity-70">
                      {formatInr(formDiscount.originalPriceInr)}
                    </span>{" "}
                    •{" "}
                    <strong className="text-[#ff4d00]">
                      {formDiscount.discountPercent}% OFF
                    </strong>{" "}
                    (Save {formatInr(formDiscount.savingsInr)})
                  </span>
                ) : (
                  <span>
                    Set an Original Price higher than Offer Price to automatically
                    show the discount % on the website.
                  </span>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                    <Tag className="h-3 w-3" />
                    <span>Website Product Tags (Manual / Quick Add)</span>
                  </label>
                  {form.badge.trim() && (
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, badge: "" })}
                      className="font-mono text-[10px] font-semibold text-[#5e6470] underline hover:text-[#0b0c0e]"
                    >
                      Clear Tags
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  maxLength={120}
                  value={form.badge}
                  onChange={(e) => setForm({ ...form, badge: e.target.value })}
                  placeholder="e.g. Limited Edition, Most Purchased (leave blank for no tag)"
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#d6d9e0] px-3 text-sm"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {PRESET_PRODUCT_TAGS.map((tag) => {
                    const isSelected = activeFormTags.some(
                      (item) => item.toLowerCase() === tag.toLowerCase()
                    );
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => togglePresetTag(tag)}
                        className={`rounded-full border px-2.5 py-1 font-mono text-[10px] font-semibold uppercase transition-colors ${
                          isSelected
                            ? "border-[#0d0e11] bg-[#0d0e11] text-white"
                            : "border-[#d6d9e0] bg-[#f8f9fb] text-[#5e6470] hover:border-[#0b0c0e] hover:text-[#0b0c0e]"
                        }`}
                      >
                        {isSelected ? `✓ ${tag}` : `+ ${tag}`}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                  Primary Image (Upload to ztoitech.com/einar/ or URL)
                </label>
                <div className="mt-1 flex flex-wrap gap-2">
                  <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#0d0e11] px-3.5 text-xs font-semibold text-white hover:bg-[#262930]">
                    {uploadingImage ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    <span>{uploadingImage ? "Uploading..." : "Upload Image"}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={(e) => handleImageUpload(e, "primary")}
                      disabled={uploadingImage}
                      className="hidden"
                    />
                  </label>

                  <select
                    value=""
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val) {
                        setForm((prev) => {
                          const existing = prev.galleryText
                            .split(/\r?\n/)
                            .map((s) => s.trim())
                            .filter(Boolean);
                          const merged = [
                            val,
                            ...existing.filter((x) => x !== val),
                          ];
                          return {
                            ...prev,
                            primaryImage: val,
                            galleryText: merged.join("\n"),
                          };
                        });
                      }
                    }}
                    className="min-h-[40px] flex-1 rounded-xl border border-[#d6d9e0] px-2 text-xs"
                  >
                    <option value="">Choose Uploaded or Studio Asset...</option>
                    {uploadedMedia.map((m) => (
                      <option key={m.id} value={m.fileUrl}>
                        [Uploaded] {m.originalName}
                      </option>
                    ))}
                    {AVAILABLE_IMAGES.map((img) => (
                      <option key={img} value={img}>
                        [Studio] {img.replace("/images/", "")}
                      </option>
                    ))}
                  </select>
                </div>

                <input
                  type="text"
                  required
                  value={form.primaryImage}
                  onChange={(e) =>
                    setForm({ ...form, primaryImage: e.target.value })
                  }
                  className="mt-2 min-h-[40px] w-full rounded-xl border border-[#d6d9e0] px-3 font-mono text-xs"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                    Gallery Images (1 URL per line)
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1 font-mono text-[10px] font-semibold text-[#0b0c0e] underline">
                    <Upload className="h-3 w-3" />
                    <span>+ Upload Gallery Image</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={(e) => handleImageUpload(e, "gallery")}
                      disabled={uploadingImage}
                      className="hidden"
                    />
                  </label>
                </div>
                <textarea
                  rows={2}
                  value={form.galleryText}
                  onChange={(e) =>
                    setForm({ ...form, galleryText: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-[#d6d9e0] p-2.5 font-mono text-xs"
                />
              </div>

              <div>
                <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                  Description
                </label>
                <textarea
                  rows={3}
                  required
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-[#d6d9e0] p-3 text-sm"
                />
              </div>

              <div>
                <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                  Stock Per Size
                </label>
                <div className="mt-1.5 grid grid-cols-5 gap-2">
                  {form.sizes.map((s) => (
                    <div key={s} className="rounded-xl bg-[#f6f7f9] p-2">
                      <span className="block text-center font-mono text-[10px] font-bold">
                        {s}
                      </span>
                      <input
                        type="number"
                        min={0}
                        value={form.stockBySize[s] ?? 0}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            stockBySize: {
                              ...form.stockBySize,
                              [s]: Number(e.target.value),
                            },
                          })
                        }
                        className="mt-1 min-h-[34px] w-full rounded-lg border border-[#d6d9e0] bg-white px-2 text-center font-mono text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-5 pt-1 text-xs font-medium">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.isFeatured}
                    onChange={(e) =>
                      setForm({ ...form, isFeatured: e.target.checked })
                    }
                  />
                  <span>Show on Home Page</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) =>
                      setForm({ ...form, isActive: e.target.checked })
                    }
                  />
                  <span>Active in Storefront</span>
                </label>
              </div>

              {err && <p className="text-xs font-medium text-red-600">{err}</p>}

              <button
                type="submit"
                disabled={saving}
                className="min-h-[46px] w-full rounded-xl bg-[#0d0e11] text-xs font-semibold tracking-wider text-white uppercase disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Product"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
