"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight, ExternalLink, Loader2, Upload, X } from "lucide-react";
import { useStore } from "@/components/StoreProvider";

interface MediaOption {
  id: number;
  originalName: string;
  fileUrl: string;
  category: string;
}

export default function AdminPopupPage() {
  const { user, authLoading } = useStore();
  const [isActive, setIsActive] = useState(false);
  const [title, setTitle] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [redirectUrl, setRedirectUrl] = useState("/shop");
  const [savedMedia, setSavedMedia] = useState<MediaOption[]>([]);

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    if (authLoading || user?.role !== "admin") return;
    let active = true;
    Promise.all([
      fetch("/api/admin/popup", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
      fetch("/api/admin/upload?category=popup", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
    ])
      .then(([popupData, mediaData]) => {
        if (!active) return;
        if (popupData?.popup) {
          setIsActive(Boolean(popupData.popup.isActive));
          setTitle(popupData.popup.title || "");
          setImageUrl(popupData.popup.imageUrl || "");
          setRedirectUrl(popupData.popup.redirectUrl || "/shop");
        }
        if (mediaData?.files) {
          setSavedMedia(mediaData.files);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [authLoading, user]);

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
        setErr(data?.error || "Could not upload popup banner.");
        return;
      }
      setImageUrl(data.media.fileUrl);
      setSavedMedia((prev) => [data.media, ...prev]);
      setMsg("Popup banner uploaded to ztoitech.com/einar/ and saved to DB.");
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
      const res = await fetch("/api/admin/popup", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isActive,
          title: title.trim(),
          imageUrl: imageUrl.trim(),
          redirectUrl: redirectUrl.trim() || "/shop",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data?.error || "Could not save popup settings.");
        return;
      }
      setMsg(
        isActive
          ? "Offer popup is ON and live on the home page."
          : "Offer popup saved and turned OFF."
      );
    } catch {
      setErr("Network error while saving settings.");
    } finally {
      setSaving(false);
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
            Home Page Offer Banner
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#0b0c0e] sm:text-3xl">
            HOME OFFER POPUP
          </h1>
        </div>

        <span
          className={`rounded-full px-3.5 py-1.5 font-mono text-xs font-semibold uppercase ${
            isActive
              ? "bg-emerald-100 text-emerald-800"
              : "bg-zinc-200 text-zinc-700"
          }`}
        >
          {isActive ? "Active on Home Page" : "Turned Off"}
        </span>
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSave}
          className="space-y-5 rounded-3xl border border-[#dfe2e7] bg-white p-6 lg:col-span-6"
        >
          <div className="flex items-center justify-between rounded-2xl border border-[#eceef1] bg-[#f6f7f9] p-4">
            <div>
              <p className="font-display text-sm font-bold text-[#0b0c0e]">
                Show Offer Popup on Home Page
              </p>
              <p className="text-xs text-[#5e6470]">
                Turn ON to display this banner popup when visitors open `/`.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isActive}
              onClick={() => setIsActive((v) => !v)}
              className={`relative inline-flex h-7 w-13 shrink-0 items-center rounded-full transition-colors ${
                isActive ? "bg-[#0d0e11]" : "bg-[#cfd3db]"
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  isActive ? "translate-x-7" : "translate-x-1"
                }`}
              />
            </button>
          </div>

          <div>
            <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
              Offer Title
            </label>
            <input
              type="text"
              maxLength={180}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Monolith Drop 01 — Flat 15% Off"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#d6d9e0] px-3.5 text-sm"
            />
          </div>

          <div>
            <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
              Banner Image (Uploaded to ztoitech.com/einar/)
            </label>
            <div className="mt-1.5 flex flex-wrap gap-2">
              <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl bg-[#0d0e11] px-4 text-xs font-semibold text-white hover:bg-[#262930]">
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

              {savedMedia.length > 0 && (
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value) setImageUrl(e.target.value);
                  }}
                  className="min-h-[42px] rounded-xl border border-[#d6d9e0] bg-white px-3 text-xs"
                >
                  <option value="">Choose Uploaded Popup Image...</option>
                  {savedMedia.map((m) => (
                    <option key={m.id} value={m.fileUrl}>
                      {m.originalName}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <input
              type="text"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://ztoitech.com/einar/uploads/popup/..."
              className="mt-2.5 min-h-[42px] w-full rounded-xl border border-[#d6d9e0] px-3.5 font-mono text-xs"
            />
          </div>

          <div>
            <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
              Click Redirect Link
            </label>
            <input
              type="text"
              required
              value={redirectUrl}
              onChange={(e) => setRedirectUrl(e.target.value)}
              placeholder="/shop or https://..."
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#d6d9e0] px-3.5 font-mono text-xs"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[
                { label: "All T-Shirts (/shop)", href: "/shop" },
                { label: "Home Collection (/#collection)", href: "/#collection" },
                {
                  label: "Jet Black Tee",
                  href: "/products/jet-black-spartan-tee",
                },
              ].map((preset) => (
                <button
                  key={preset.href}
                  type="button"
                  onClick={() => setRedirectUrl(preset.href)}
                  className="rounded-full border border-[#dfe2e7] bg-[#f6f7f9] px-2.5 py-1 font-mono text-[10px] text-[#262930] hover:border-[#0b0c0e]"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving || uploading}
            className="min-h-[46px] w-full rounded-xl bg-[#0d0e11] text-xs font-semibold tracking-wider text-white uppercase disabled:opacity-50"
          >
            {saving ? "Saving Settings..." : "Save Offer Popup"}
          </button>
        </form>

        {/* Live Visual Preview */}
        <div className="rounded-3xl border border-[#dfe2e7] bg-white p-6 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#0b0c0e]">
              Live Banner Preview
            </h2>
            {redirectUrl && (
              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#5e6470]">
                <ExternalLink className="h-3 w-3" />
                <span>{redirectUrl}</span>
              </span>
            )}
          </div>

          <div className="mt-4 flex items-center justify-center rounded-2xl bg-[#0b0c0e]/10 p-5 sm:p-8">
            <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-[#dfe2e7] bg-white shadow-2xl">
              <div className="absolute top-3 right-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#0b0c0e] shadow">
                <X className="h-4 w-4" />
              </div>

              <div className="relative aspect-[16/10] w-full bg-[#eceef1]">
                {imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={imageUrl}
                    alt={title || "Offer banner preview"}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center p-6 text-center font-mono text-xs text-[#5e6470]">
                    Upload or enter a banner image URL to preview
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 bg-white px-5 py-4">
                <div className="min-w-0">
                  <p className="font-mono text-[10px] tracking-[0.18em] text-[#5e6470] uppercase">
                    EINAR™ Special Offer
                  </p>
                  <p className="mt-0.5 truncate font-display text-base font-bold text-[#0b0c0e]">
                    {title || "Offer Title"}
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#0d0e11] px-4 py-2 text-xs font-semibold text-white">
                  <span>View</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
