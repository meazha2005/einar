"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  ExternalLink,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import type { HeroBannerRecord } from "@/lib/heroBanners";
import { useStore } from "@/components/StoreProvider";

interface MediaOption {
  id: number;
  originalName: string;
  fileUrl: string;
  category: string;
}

interface ProductOption {
  id: number;
  name: string;
  slug: string;
}

interface BannerFormState {
  id?: number;
  title: string;
  imageUrl: string;
  redirectUrl: string;
  sortOrder: number;
  isActive: boolean;
}

const STUDIO_HERO_ASSETS = [
  { label: "Obsidian Hero", url: "/images/hero-warrior-tee.jpg" },
  { label: "Warrior Stance", url: "/images/lookbook-warrior-stance.jpg" },
  { label: "Chalk Editorial", url: "/images/hero-chalk-editorial.jpg" },
  { label: "Fabric Craft", url: "/images/craft-fabric-detail.jpg" },
];

function getNextSortOrder(list: HeroBannerRecord[]): number {
  if (list.length === 0) return 1;
  return Math.max(...list.map((b) => Number(b.sortOrder) || 0)) + 1;
}

export default function AdminHeroBannersPage() {
  const { user, authLoading } = useStore();
  const [banners, setBanners] = useState<HeroBannerRecord[]>([]);
  const [savedMedia, setSavedMedia] = useState<MediaOption[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);

  const [form, setForm] = useState<BannerFormState>({
    title: "",
    imageUrl: "",
    redirectUrl: "/shop",
    sortOrder: 1,
    isActive: true,
  });

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    if (authLoading || user?.role !== "admin") return;
    let active = true;
    Promise.all([
      fetch("/api/admin/hero-banners", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
      fetch("/api/admin/upload?category=popup", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
      fetch("/api/admin/products", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
    ])
      .then(([bannerData, mediaData, prodData]) => {
        if (!active) return;
        const list: HeroBannerRecord[] = bannerData?.banners || [];
        setBanners(list);
        setForm({
          title: "",
          imageUrl: "",
          redirectUrl: "/shop",
          sortOrder: getNextSortOrder(list),
          isActive: true,
        });
        if (mediaData?.files) {
          setSavedMedia(mediaData.files);
        }
        if (prodData?.products) {
          setProducts(
            prodData.products.map((p: ProductOption) => ({
              id: p.id,
              name: p.name,
              slug: p.slug,
            }))
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [authLoading, user]);

  const activeCount = useMemo(
    () => banners.filter((b) => b.isActive).length,
    [banners]
  );

  const resetToCreate = (nextList: HeroBannerRecord[] = banners) => {
    setForm({
      title: "",
      imageUrl: "",
      redirectUrl: "/shop",
      sortOrder: getNextSortOrder(nextList),
      isActive: true,
    });
  };

  const handleEdit = (b: HeroBannerRecord) => {
    setErr("");
    setMsg("");
    setForm({
      id: b.id,
      title: b.title,
      imageUrl: b.imageUrl,
      redirectUrl: b.redirectUrl || "/shop",
      sortOrder: b.sortOrder,
      isActive: b.isActive,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleUploadBanner = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setErr("");
    setMsg("");
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("category", "popup");
      fd.append("file", file);

      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data?.media?.fileUrl) {
        setErr(data?.error || "Could not upload hero banner image.");
        return;
      }
      setForm((prev) => ({ ...prev, imageUrl: data.media.fileUrl }));
      setSavedMedia((prev) => [data.media, ...prev]);
      setMsg("Banner image uploaded to ztoitech.com/einar/ and saved to DB.");
    } catch {
      setErr("Network error during upload.");
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        imageUrl: form.imageUrl.trim(),
        redirectUrl: form.redirectUrl.trim() || "/shop",
        sortOrder: Number.isFinite(Number(form.sortOrder))
          ? Math.max(0, Math.round(Number(form.sortOrder)))
          : 1,
        isActive: form.isActive,
      };

      const isEdit = Boolean(form.id);
      const url = isEdit
        ? `/api/admin/hero-banners/${form.id}`
        : "/api/admin/hero-banners";
      const method = isEdit ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data?.error || "Could not save hero banner.");
        return;
      }

      const nextList: HeroBannerRecord[] = data.banners || [];
      setBanners(nextList);
      resetToCreate(nextList);
      setMsg(
        isEdit
          ? "Hero banner updated and synced with home page slider."
          : "New hero banner added to home page slider."
      );
    } catch {
      setErr("Network error while saving hero banner.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (b: HeroBannerRecord) => {
    setErr("");
    setMsg("");
    setBusyId(b.id);
    try {
      const res = await fetch(`/api/admin/hero-banners/${b.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !b.isActive }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data?.error || "Could not update banner status.");
        return;
      }
      setBanners(data.banners || []);
      setMsg(
        !b.isActive
          ? `Banner #${b.sortOrder} turned ON in hero slider.`
          : `Banner #${b.sortOrder} turned OFF.`
      );
    } catch {
      setErr("Network error while toggling status.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (b: HeroBannerRecord) => {
    if (!window.confirm(`Delete hero banner "${b.title || `#${b.id}`}"?`)) {
      return;
    }
    setErr("");
    setMsg("");
    setBusyId(b.id);
    try {
      const res = await fetch(`/api/admin/hero-banners/${b.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data?.error || "Could not delete banner.");
        return;
      }
      const nextList: HeroBannerRecord[] = data.banners || [];
      setBanners(nextList);
      if (form.id === b.id) {
        resetToCreate(nextList);
      }
      setMsg("Hero banner deleted.");
    } catch {
      setErr("Network error while deleting banner.");
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-64 animate-pulse rounded-xl bg-[#e5e7eb]" />
        <div className="h-80 animate-pulse rounded-3xl bg-[#eceef1]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="font-mono text-[11px] font-medium tracking-[0.2em] text-[#5e6470] uppercase">
            Home Page Hero Section
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#0b0c0e] sm:text-3xl">
            HERO BANNER SLIDER
          </h1>
          <p className="mt-1 text-xs text-[#5e6470]">
            Banners display on the top on mobile and right side on laptop / PC,
            ordered by sort number.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="rounded-full bg-[#0d0e11] px-3.5 py-1.5 font-mono text-xs font-semibold text-white uppercase">
            {activeCount} Active {activeCount === 1 ? "Slide" : "Slides"}
          </span>
          {form.id && (
            <button
              type="button"
              onClick={() => resetToCreate()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#d6d9e0] bg-white px-4 text-xs font-semibold text-[#0b0c0e] hover:border-[#0b0c0e]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add New Banner</span>
            </button>
          )}
        </div>
      </div>

      {msg && (
        <div className="rounded-2xl border border-[#dfe2e7] bg-white px-4 py-3 font-mono text-xs text-[#0b0c0e]">
          {msg}
        </div>
      )}

      {err && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {err}
        </div>
      )}

      {/* Add / Edit Form + Live Preview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-3xl border border-[#dfe2e7] bg-white p-6 lg:col-span-6"
        >
          <div className="flex items-center justify-between border-b border-[#eceef1] pb-3">
            <h2 className="font-display text-lg font-bold text-[#0b0c0e]">
              {form.id ? `Edit Banner #${form.sortOrder}` : "Add New Hero Banner"}
            </h2>
            <button
              type="button"
              role="switch"
              aria-checked={form.isActive}
              onClick={() =>
                setForm((prev) => ({ ...prev, isActive: !prev.isActive }))
              }
              className="flex items-center gap-2 text-xs font-semibold text-[#0b0c0e]"
            >
              <span>{form.isActive ? "ON (Active)" : "OFF (Paused)"}</span>
              <span
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  form.isActive ? "bg-[#0d0e11]" : "bg-[#cfd3db]"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    form.isActive ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
            <div className="sm:col-span-9">
              <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                Banner Title (Optional Caption)
              </label>
              <input
                type="text"
                maxLength={180}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Monolith Drop 01 — Flat 15% Off"
                className="mt-1 min-h-[42px] w-full rounded-xl border border-[#d6d9e0] px-3.5 text-sm"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                Sort Number
              </label>
              <input
                type="number"
                required
                min={0}
                max={9999}
                value={form.sortOrder}
                onChange={(e) =>
                  setForm({
                    ...form,
                    sortOrder: Number.parseInt(e.target.value, 10) || 0,
                  })
                }
                className="mt-1 min-h-[42px] w-full rounded-xl border border-[#d6d9e0] px-3 font-mono text-sm font-semibold"
              />
            </div>
          </div>

          <div>
            <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
              Banner Image (Uploaded to ztoitech.com/einar/ or URL)
            </label>
            <div className="mt-1.5 flex flex-wrap gap-2">
              <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl bg-[#0d0e11] px-4 text-xs font-semibold text-white hover:bg-[#262930]">
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                <span>{uploading ? "Uploading..." : "Upload Banner Image"}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleUploadBanner}
                  disabled={uploading}
                  className="hidden"
                />
              </label>

              <select
                value=""
                onChange={(e) => {
                  if (e.target.value) {
                    setForm((prev) => ({ ...prev, imageUrl: e.target.value }));
                  }
                }}
                className="min-h-[40px] flex-1 rounded-xl border border-[#d6d9e0] bg-white px-3 text-xs"
              >
                <option value="">Choose Uploaded or Studio Asset...</option>
                {savedMedia.map((m) => (
                  <option key={m.id} value={m.fileUrl}>
                    [Uploaded] {m.originalName}
                  </option>
                ))}
                {STUDIO_HERO_ASSETS.map((asset) => (
                  <option key={asset.url} value={asset.url}>
                    [Studio] {asset.label}
                  </option>
                ))}
              </select>
            </div>

            <input
              type="text"
              required
              value={form.imageUrl}
              onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
              placeholder="https://ztoitech.com/einar/uploads/popup/... or /images/..."
              className="mt-2 min-h-[42px] w-full rounded-xl border border-[#d6d9e0] px-3.5 font-mono text-xs"
            />
          </div>

          <div>
            <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
              Click Redirect Link
            </label>
            <input
              type="text"
              required
              value={form.redirectUrl}
              onChange={(e) =>
                setForm({ ...form, redirectUrl: e.target.value })
              }
              placeholder="/shop or /products/jet-black-spartan-tee or https://..."
              className="mt-1 min-h-[42px] w-full rounded-xl border border-[#d6d9e0] px-3.5 font-mono text-xs"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[
                { label: "All T-Shirts (/shop)", href: "/shop" },
                { label: "Home Collection (/#collection)", href: "/#collection" },
                ...products.slice(0, 3).map((p) => ({
                  label: p.name,
                  href: `/products/${p.slug}`,
                })),
              ].map((preset) => (
                <button
                  key={preset.href}
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({ ...prev, redirectUrl: preset.href }))
                  }
                  className="rounded-full border border-[#dfe2e7] bg-[#f6f7f9] px-2.5 py-1 font-mono text-[10px] text-[#262930] hover:border-[#0b0c0e]"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-2.5 pt-1">
            <button
              type="submit"
              disabled={saving || uploading}
              className="min-h-[46px] flex-1 rounded-xl bg-[#0d0e11] text-xs font-semibold tracking-wider text-white uppercase disabled:opacity-50"
            >
              {saving
                ? "Saving..."
                : form.id
                  ? "Update Banner"
                  : "Add Banner to Slider"}
            </button>
            {form.id && (
              <button
                type="button"
                onClick={() => resetToCreate()}
                className="min-h-[46px] rounded-xl border border-[#d6d9e0] px-5 text-xs font-semibold text-[#5e6470] hover:text-[#0b0c0e]"
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        {/* Live Slide Card Preview */}
        <div className="rounded-3xl border border-[#dfe2e7] bg-white p-6 lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-[#0b0c0e]">
              Live Hero Banner Preview
            </h2>
            {form.redirectUrl && (
              <span className="inline-flex max-w-[220px] items-center gap-1 truncate font-mono text-[11px] text-[#5e6470]">
                <ExternalLink className="h-3 w-3 shrink-0" />
                <span className="truncate">{form.redirectUrl}</span>
              </span>
            )}
          </div>

          <div className="mt-4 rounded-2xl bg-[#f4f5f7] p-4 sm:p-6">
            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-[#dfe2e7] bg-[#e5e7eb] shadow-md">
              {form.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={form.imageUrl}
                  alt={form.title || "Hero banner preview"}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center p-6 text-center font-mono text-xs text-[#5e6470]">
                  Upload or choose a banner image URL to preview
                </div>
              )}

              {form.title && (
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-gradient-to-t from-[#0b0c0e]/85 via-[#0b0c0e]/45 to-transparent p-4 pt-10 text-white">
                  <div className="min-w-0">
                    <span className="font-mono text-[10px] tracking-[0.16em] text-white/75 uppercase">
                      Slide #{form.sortOrder}
                    </span>
                    <p className="truncate font-display text-base font-bold">
                      {form.title}
                    </p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-3.5 py-1.5 text-[11px] font-semibold text-[#0b0c0e]">
                    <span>Explore</span>
                    <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Configured Banners List */}
      <div className="rounded-3xl border border-[#dfe2e7] bg-white p-6">
        <div className="flex items-center justify-between gap-3 border-b border-[#eceef1] pb-4">
          <h2 className="font-display text-lg font-bold text-[#0b0c0e]">
            All Hero Banners ({banners.length})
          </h2>
          <p className="font-mono text-[11px] text-[#5e6470]">
            Sorted low to high by Sort Number
          </p>
        </div>

        {banners.length === 0 ? (
          <div className="py-10 text-center text-sm text-[#5e6470]">
            No banners added yet. Use the form above to add your first hero
            banner slide.
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {banners.map((b) => (
              <div
                key={b.id}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#dfe2e7] bg-[#f8f9fb]"
              >
                <div>
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#eceef1]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={b.imageUrl}
                      alt={b.title || `Hero banner ${b.sortOrder}`}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute top-2.5 left-2.5 rounded-full bg-[#0d0e11]/90 px-2.5 py-1 font-mono text-[10px] font-bold text-white">
                      Sort #{b.sortOrder}
                    </span>
                    <button
                      type="button"
                      disabled={busyId === b.id}
                      onClick={() => handleToggleActive(b)}
                      className={`absolute top-2.5 right-2.5 rounded-full px-2.5 py-1 font-mono text-[10px] font-semibold uppercase ${
                        b.isActive
                          ? "bg-emerald-600 text-white"
                          : "bg-zinc-700 text-white"
                      }`}
                    >
                      {b.isActive ? "Active" : "Paused"}
                    </button>
                  </div>

                  <div className="p-4">
                    <p className="truncate font-display text-sm font-bold text-[#0b0c0e]">
                      {b.title || "Untitled Hero Banner"}
                    </p>
                    <p className="mt-1 truncate font-mono text-[11px] text-[#5e6470]">
                      Link: {b.redirectUrl}
                    </p>
                  </div>
                </div>

                <div className="flex gap-2 border-t border-[#e5e7eb] bg-white p-3">
                  <button
                    type="button"
                    onClick={() => handleEdit(b)}
                    className="flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#d6d9e0] text-xs font-semibold text-[#0b0c0e] hover:border-[#0b0c0e]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === b.id}
                    onClick={() => handleDelete(b)}
                    aria-label="Delete banner"
                    className="flex h-[36px] w-[36px] items-center justify-center rounded-xl border border-[#d6d9e0] text-[#5e6470] hover:border-red-500 hover:text-red-600 disabled:opacity-45"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
