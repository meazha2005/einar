"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, Copy, Download, Mail, Search, Trash2 } from "lucide-react";
import { useStore } from "@/components/StoreProvider";
import {
  formatIndianDateTime,
  getIndianOrderDateStamp,
} from "@/lib/format";

interface SubscriberRow {
  id: number;
  email: string;
  createdAt: string;
}

export default function AdminNewsletterPage() {
  const { user, authLoading } = useStore();
  const [subscribers, setSubscribers] = useState<SubscriberRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [err, setErr] = useState("");

  const loadSubscribers = useCallback(async () => {
    if (authLoading || user?.role !== "admin") return;
    setLoading(true);
    setErr("");
    try {
      const qs = search.trim()
        ? `?search=${encodeURIComponent(search.trim())}`
        : "";
      const res = await fetch(`/api/admin/newsletter${qs}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data?.error || "Could not load subscribers.");
        return;
      }
      setSubscribers(data.subscribers || []);
    } catch {
      setErr("Network error while loading subscribers.");
    } finally {
      setLoading(false);
    }
  }, [authLoading, user, search]);

  useEffect(() => {
    if (authLoading || user?.role !== "admin") return;
    const t = window.setTimeout(loadSubscribers, 180);
    return () => window.clearTimeout(t);
  }, [authLoading, user, loadSubscribers]);

  const handleCopy = async (row: SubscriberRow) => {
    try {
      await navigator.clipboard.writeText(row.email);
      setCopiedId(row.id);
      window.setTimeout(() => setCopiedId(null), 1200);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleDelete = async (row: SubscriberRow) => {
    if (!window.confirm(`Remove "${row.email}" from newsletter list?`)) return;
    setErr("");
    const res = await fetch(`/api/admin/newsletter?id=${row.id}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const d = await res.json().catch(() => null);
      setErr(d?.error || "Could not remove subscriber.");
      return;
    }
    setSubscribers((prev) => prev.filter((s) => s.id !== row.id));
    setNotice(`Removed ${row.email}.`);
  };

  const handleExportCsv = () => {
    if (subscribers.length === 0) return;
    const header = "ID,Email,Subscribed At\n";
    const rows = subscribers
      .map(
        (s) =>
          `${s.id},"${s.email.replace(/"/g, '""')}","${formatIndianDateTime(
            s.createdAt
          )} IST"`
      )
      .join("\n");
    const blob = new Blob([header + rows], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const stamp = getIndianOrderDateStamp();
    a.href = url;
    a.download = `einar-newsletter-subscribers-${stamp.slice(0, 4)}-${stamp.slice(4, 6)}-${stamp.slice(6, 8)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="font-mono text-[11px] font-medium tracking-[0.2em] text-[#5e6470] uppercase">
            Early Drop Updates
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#0b0c0e] sm:text-3xl">
            NEWSLETTER SUBSCRIBERS ({subscribers.length})
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5e6470]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search email..."
              className="min-h-[40px] rounded-full border border-[#d6d9e0] bg-white pr-4 pl-9 text-xs"
            />
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={subscribers.length === 0}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#0d0e11] px-4 text-xs font-semibold text-white disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-2xl border border-[#dfe2e7] bg-white px-4 py-3 font-mono text-xs text-[#0b0c0e]">
          {notice}
        </div>
      )}

      {err && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {err}
        </div>
      )}

      {loading ? (
        <div className="h-56 animate-pulse rounded-3xl bg-[#eceef1]" />
      ) : subscribers.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#cfd3db] bg-white p-12 text-center">
          <Mail className="mx-auto h-9 w-9 text-[#5e6470]" />
          <p className="mt-3 font-display text-lg font-bold text-[#0b0c0e]">
            No subscribers found
          </p>
          <p className="mt-1 text-xs text-[#5e6470]">
            Emails joined from the website footer newsletter form appear here
            automatically.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-[#dfe2e7] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#dfe2e7] bg-[#f6f7f9] font-mono text-[10px] text-[#5e6470] uppercase">
                  <th className="px-5 py-3.5">#</th>
                  <th className="px-5 py-3.5">Email Address</th>
                  <th className="px-5 py-3.5">Subscribed On</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eceef1]">
                {subscribers.map((row, idx) => (
                  <tr key={row.id} className="hover:bg-[#f9fafb]">
                    <td className="px-5 py-3.5 font-mono text-xs text-[#5e6470]">
                      {idx + 1}
                    </td>
                    <td className="px-5 py-3.5 font-medium text-[#0b0c0e]">
                      {row.email}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-[#5e6470]">
                      {formatIndianDateTime(row.createdAt)} IST
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopy(row)}
                          aria-label="Copy email"
                          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#d6d9e0] px-2.5 text-xs font-medium text-[#0b0c0e] hover:border-[#0b0c0e]"
                        >
                          {copiedId === row.id ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(row)}
                          aria-label="Delete subscriber"
                          className="inline-flex min-h-[34px] items-center justify-center rounded-lg border border-[#d6d9e0] px-2.5 text-[#5e6470] hover:border-red-500 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
