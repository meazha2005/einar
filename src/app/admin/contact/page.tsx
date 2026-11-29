"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Mail, MessageSquare, Phone, Search, Trash2 } from "lucide-react";
import { useStore } from "@/components/StoreProvider";

interface ContactMessageRow {
  id: number;
  name: string;
  email: string;
  phone: string;
  message: string;
  status: "new" | "read" | "replied";
  createdAt: string;
}

const STATUS_FILTERS: { id: "all" | "new" | "read" | "replied"; label: string }[] = [
  { id: "all", label: "All Enquiries" },
  { id: "new", label: "New" },
  { id: "read", label: "Read" },
  { id: "replied", label: "Replied" },
];

export default function AdminContactPage() {
  const { user, authLoading } = useStore();
  const [messages, setMessages] = useState<ContactMessageRow[]>([]);
  const [statusFilter, setStatusFilter] = useState<"all" | "new" | "read" | "replied">("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [err, setErr] = useState("");

  const loadMessages = useCallback(async () => {
    if (authLoading || user?.role !== "admin") return;
    setLoading(true);
    setErr("");
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (search.trim()) params.set("search", search.trim());

      const res = await fetch(`/api/admin/contact?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data?.error || "Could not load contact submissions.");
        return;
      }
      setMessages(data.messages || []);
    } catch {
      setErr("Network error loading contact submissions.");
    } finally {
      setLoading(false);
    }
  }, [authLoading, user, statusFilter, search]);

  useEffect(() => {
    if (authLoading || user?.role !== "admin") return;
    const t = window.setTimeout(loadMessages, 180);
    return () => window.clearTimeout(t);
  }, [authLoading, user, loadMessages]);

  const handleStatusChange = async (
    id: number,
    nextStatus: "new" | "read" | "replied"
  ) => {
    setErr("");
    const res = await fetch("/api/admin/contact", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: nextStatus }),
    });
    if (!res.ok) {
      const d = await res.json().catch(() => null);
      setErr(d?.error || "Could not update status.");
      return;
    }
    setMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, status: nextStatus } : m))
    );
    setNotice(`Enquiry status updated to "${nextStatus}".`);
  };

  const handleDelete = async (row: ContactMessageRow) => {
    if (!window.confirm(`Delete contact enquiry from "${row.name}"?`)) return;
    setErr("");
    const res = await fetch(`/api/admin/contact?id=${row.id}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const d = await res.json().catch(() => null);
      setErr(d?.error || "Could not delete enquiry.");
      return;
    }
    setMessages((prev) => prev.filter((m) => m.id !== row.id));
    setNotice(`Removed enquiry from ${row.name}.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="font-mono text-[11px] font-medium tracking-[0.2em] text-[#5e6470] uppercase">
            Customer Enquiries
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#0b0c0e] sm:text-3xl">
            CONTACT SUBMISSIONS ({messages.length})
          </h1>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5e6470]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, phone..."
            className="min-h-[40px] rounded-full border border-[#d6d9e0] bg-white pr-4 pl-9 text-xs"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatusFilter(tab.id)}
            className={`min-h-[36px] rounded-full px-4 text-xs font-semibold transition-colors ${
              statusFilter === tab.id
                ? "bg-[#0d0e11] text-white"
                : "border border-[#dfe2e7] bg-white text-[#454a54] hover:border-[#0b0c0e]"
            }`}
          >
            {tab.label}
          </button>
        ))}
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
      ) : messages.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#cfd3db] bg-white p-12 text-center">
          <MessageSquare className="mx-auto h-9 w-9 text-[#5e6470]" />
          <p className="mt-3 font-display text-lg font-bold text-[#0b0c0e]">
            No contact submissions found
          </p>
          <p className="mt-1 text-xs text-[#5e6470]">
            Messages submitted via the Contact Us page will show here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {messages.map((item) => (
            <article
              key={item.id}
              className="rounded-3xl border border-[#dfe2e7] bg-white p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#eceef1] pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-bold text-[#0b0c0e]">
                      {item.name}
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                        item.status === "new"
                          ? "bg-[#0d0e11] text-white"
                          : item.status === "replied"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-zinc-200 text-zinc-700"
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-[#454a54]">
                    <a
                      href={`mailto:${item.email}`}
                      className="inline-flex items-center gap-1.5 hover:text-[#0b0c0e] hover:underline"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      <span>{item.email}</span>
                    </a>
                    <a
                      href={`tel:${item.phone}`}
                      className="inline-flex items-center gap-1.5 font-mono hover:text-[#0b0c0e] hover:underline"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      <span>{item.phone}</span>
                    </a>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] text-[#5e6470]">
                    {new Date(item.createdAt).toLocaleString("en-IN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </span>

                  <select
                    value={item.status}
                    aria-label={`Status for ${item.name}`}
                    onChange={(e) =>
                      handleStatusChange(
                        item.id,
                        e.target.value as "new" | "read" | "replied"
                      )
                    }
                    className="min-h-[34px] rounded-lg border border-[#d6d9e0] bg-[#f9fafb] px-2.5 text-xs font-medium"
                  >
                    <option value="new">New</option>
                    <option value="read">Read</option>
                    <option value="replied">Replied</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => handleDelete(item)}
                    aria-label="Delete enquiry"
                    className="flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-[#d6d9e0] text-[#5e6470] hover:border-red-500 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-[#262930]">
                {item.message}
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
