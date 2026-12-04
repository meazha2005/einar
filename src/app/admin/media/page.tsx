"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Loader2,
  Trash2,
  Upload,
} from "lucide-react";
import { useStore } from "@/components/StoreProvider";
import { formatIndianDate } from "@/lib/format";

interface MediaItem {
  id: number;
  fileName: string;
  originalName: string;
  fileUrl: string;
  relativePath: string;
  mimeType: string;
  sizeBytes: number;
  category: "product" | "popup" | "general";
  createdAt: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function AdminMediaPage() {
  const { user, authLoading } = useStore();
  const [files, setFiles] = useState<MediaItem[]>([]);
  const [filter, setFilter] = useState<"all" | "product" | "popup" | "general">(
    "all"
  );
  const [uploadCategory, setUploadCategory] = useState<
    "product" | "popup" | "general"
  >("general");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    if (authLoading || user?.role !== "admin") return;
    let active = true;
    const qs = filter === "all" ? "" : `?category=${filter}`;
    fetch(`/api/admin/upload${qs}`, { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(data?.error || "Could not load uploaded files.");
        }
        return data;
      })
      .then((data) => {
        if (active) {
          setErr("");
          setFiles(data?.files || []);
        }
      })
      .catch((e) => {
        if (active) {
          setErr(
            e instanceof Error ? e.message : "Network error loading files."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, user, filter]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setErr("");
    setMsg("");
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("category", uploadCategory);
      fd.append("file", file);

      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data?.media) {
        setErr(data?.error || "File upload failed.");
        return;
      }
      if (filter === "all" || filter === uploadCategory) {
        setFiles((prev) => [data.media, ...prev]);
      } else {
        setFilter(uploadCategory);
      }
      setMsg(`Uploaded to ${data.media.fileUrl}`);
    } catch {
      setErr("Network error uploading file.");
    } finally {
      setUploading(false);
    }
  };

  const handleCopy = async (item: MediaItem) => {
    try {
      await navigator.clipboard.writeText(item.fileUrl);
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId(null), 1200);
    } catch {
      // ignore
    }
  };

  const handleDelete = async (item: MediaItem) => {
    if (
      !window.confirm(
        `Delete "${item.originalName}" from ztoitech.com/einar/ and database?`
      )
    ) {
      return;
    }
    setErr("");
    const res = await fetch(`/api/admin/upload?id=${item.id}`, {
      method: "DELETE",
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      setErr(data?.error || "Could not delete file.");
      return;
    }
    setFiles((prev) => prev.filter((f) => f.id !== item.id));
    setMsg("File deleted from PHP storage and database.");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="font-mono text-[11px] font-medium tracking-[0.2em] text-[#5e6470] uppercase">
            PHP Storage • ztoitech.com/einar/
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#0b0c0e] sm:text-3xl">
            MEDIA & FILES ({files.length})
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={uploadCategory}
            onChange={(e) =>
              setUploadCategory(
                e.target.value as "product" | "popup" | "general"
              )
            }
            className="min-h-[42px] rounded-full border border-[#d6d9e0] bg-white px-4 text-xs font-medium"
          >
            <option value="product">Category: Product Image</option>
            <option value="popup">Category: Popup Banner</option>
            <option value="general">Category: General File / PDF</option>
          </select>

          <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-full bg-[#0d0e11] px-5 text-xs font-semibold text-white hover:bg-[#262930]">
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            <span>{uploading ? "Uploading..." : "Upload File"}</span>
            <input
              type="file"
              accept={
                uploadCategory === "general"
                  ? "image/jpeg,image/png,image/webp,image/gif,application/pdf"
                  : "image/jpeg,image/png,image/webp,image/gif"
              }
              onChange={handleUpload}
              disabled={uploading}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {/* Category Filters */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: "all", label: "All Files" },
            { id: "product", label: "Product Images" },
            { id: "popup", label: "Popup Banners" },
            { id: "general", label: "General Files" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`min-h-[36px] rounded-full px-4 text-xs font-semibold transition-colors ${
              filter === tab.id
                ? "bg-[#0d0e11] text-white"
                : "border border-[#dfe2e7] bg-white text-[#454a54] hover:border-[#0b0c0e]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {msg && (
        <div className="rounded-2xl border border-[#dfe2e7] bg-white px-4 py-3 font-mono text-xs break-all text-[#0b0c0e]">
          {msg}
        </div>
      )}

      {err && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {err}
        </div>
      )}

      {loading ? (
        <div className="h-64 animate-pulse rounded-3xl bg-[#eceef1]" />
      ) : files.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#cfd3db] bg-white p-12 text-center">
          <ImageIcon className="mx-auto h-9 w-9 text-[#5e6470]" />
          <p className="mt-3 font-display text-lg font-bold text-[#0b0c0e]">
            No files uploaded yet
          </p>
          <p className="mt-1 text-xs text-[#5e6470]">
            Upload images or PDFs above to store them cleanly inside
            ztoitech.com/einar/ and record them in the database.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {files.map((item) => {
            const isImg = item.mimeType.startsWith("image/");
            return (
              <div
                key={item.id}
                className="flex flex-col overflow-hidden rounded-3xl border border-[#dfe2e7] bg-white"
              >
                <div className="relative aspect-[4/3] w-full bg-[#f1f2f5]">
                  {isImg ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.fileUrl}
                      alt={item.originalName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center text-[#5e6470]">
                      <FileText className="h-10 w-10" />
                      <span className="mt-1 font-mono text-[10px] uppercase">
                        PDF Document
                      </span>
                    </div>
                  )}
                  <span className="absolute top-2.5 left-2.5 rounded-full bg-white/95 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#0b0c0e]">
                    {item.category}
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <p className="truncate font-display text-sm font-bold text-[#0b0c0e]">
                      {item.originalName}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-[#5e6470]">
                      {formatBytes(item.sizeBytes)} •{" "}
                      {formatIndianDate(item.createdAt)}
                    </p>
                  </div>

                  <div className="mt-3 flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCopy(item)}
                      className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#d6d9e0] px-2.5 text-xs font-semibold text-[#0b0c0e] hover:border-[#0b0c0e]"
                    >
                      {copiedId === item.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy URL</span>
                        </>
                      )}
                    </button>
                    <a
                      href={item.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Open file"
                      className="flex h-[34px] w-[34px] items-center justify-center rounded-xl border border-[#d6d9e0] text-[#0b0c0e] hover:border-[#0b0c0e]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      aria-label="Delete file"
                      className="flex h-[34px] w-[34px] items-center justify-center rounded-xl border border-[#d6d9e0] text-[#5e6470] hover:border-red-500 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
