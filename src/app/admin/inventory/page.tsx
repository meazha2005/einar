"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { Check, Minus, Plus } from "lucide-react";
import { useStore } from "@/components/StoreProvider";

interface InventoryRow {
  id: number;
  productId: number;
  skuCode: string;
  productName: string;
  categoryName?: string;
  fitType?: string;
  colourName: string;
  sizeCode: string;
  stockQty: number;
  lowStockThreshold: number;
  primaryImage: string;
  isActive: boolean;
}

export default function AdminInventoryPage() {
  const { user, authLoading } = useStore();
  const [items, setItems] = useState<InventoryRow[]>([]);
  const [filter, setFilter] = useState<"all" | "low" | "out">("all");
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [savedId, setSavedId] = useState<number | null>(null);

  useEffect(() => {
    if (authLoading || user?.role !== "admin") return;
    let active = true;
    fetch("/api/admin/inventory", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) setItems(data.items || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, user]);

  const updateStock = async (row: InventoryRow, nextQty: number) => {
    const qty = Math.max(0, nextQty);
    setSavingId(row.id);
    const res = await fetch("/api/admin/inventory", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inventoryId: row.id, stockQty: qty }),
    });
    if (res.ok) {
      const data = await res.json();
      setItems(data.items || []);
      setSavedId(row.id);
      window.setTimeout(() => setSavedId(null), 1000);
    }
    setSavingId(null);
  };

  const filtered = items.filter((i) => {
    if (filter === "out") return i.stockQty === 0;
    if (filter === "low") return i.stockQty > 0 && i.stockQty <= i.lowStockThreshold;
    return true;
  });

  const totalUnits = items.reduce((s, i) => s + i.stockQty, 0);
  const lowCount = items.filter(
    (i) => i.stockQty > 0 && i.stockQty <= i.lowStockThreshold
  ).length;
  const outCount = items.filter((i) => i.stockQty === 0).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="font-mono text-[11px] font-medium tracking-[0.2em] text-[#5e6470] uppercase">
            Live Stock Control
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#0b0c0e] sm:text-3xl">
            INVENTORY ({totalUnits} UNITS)
          </h1>
        </div>

        <div className="flex gap-2">
          {[
            { id: "all", label: `All (${items.length})` },
            { id: "low", label: `Low Stock (${lowCount})` },
            { id: "out", label: `Out of Stock (${outCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as "all" | "low" | "out")}
              className={`min-h-[38px] rounded-full px-4 text-xs font-semibold ${
                filter === tab.id
                  ? "bg-[#0d0e11] text-white"
                  : "border border-[#d6d9e0] bg-white text-[#262930]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="h-64 animate-pulse rounded-3xl bg-[#eceef1]" />
      ) : (
        <div className="overflow-hidden rounded-3xl border border-[#dfe2e7] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#dfe2e7] bg-[#f6f7f9] font-mono text-[10px] uppercase text-[#5e6470]">
                  <th className="px-4 py-3.5">Product</th>
                  <th className="px-4 py-3.5">SKU</th>
                  <th className="px-4 py-3.5">Size & Colour</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Adjust Quantity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eceef1]">
                {filtered.map((row) => (
                  <tr key={row.id} className="hover:bg-[#fafafa]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="relative h-12 w-10 shrink-0 overflow-hidden rounded-lg bg-[#f1f2f5]">
                          <Image
                            src={row.primaryImage}
                            alt={row.productName}
                            fill
                            sizes="40px"
                            className="object-cover"
                          />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-[#0b0c0e]">
                              {row.productName}
                            </span>
                            {!row.isActive && (
                              <span className="rounded bg-zinc-200 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-zinc-700 uppercase">
                                Hidden
                              </span>
                            )}
                          </div>
                          {row.categoryName && (
                            <p className="font-mono text-[10px] text-[#5e6470]">
                              {row.categoryName}
                              {row.fitType &&
                              row.fitType.trim().toLowerCase() !==
                                row.categoryName.toLowerCase()
                                ? ` • ${row.fitType}`
                                : ""}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#5e6470]">
                      {row.skuCode}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-medium">
                      Size {row.sizeCode} • {row.colourName}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-1 font-mono text-[10px] font-semibold uppercase ${
                          row.stockQty === 0
                            ? "bg-red-50 text-red-700"
                            : row.stockQty <= row.lowStockThreshold
                              ? "bg-amber-50 text-amber-800"
                              : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {row.stockQty === 0
                          ? "Out"
                          : row.stockQty <= row.lowStockThreshold
                            ? "Low"
                            : "Healthy"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={savingId === row.id || row.stockQty === 0}
                          onClick={() => updateStock(row, row.stockQty - 1)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#d6d9e0] hover:border-[#0b0c0e] disabled:opacity-40"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="number"
                          min={0}
                          value={row.stockQty}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setItems((prev) =>
                              prev.map((x) =>
                                x.id === row.id ? { ...x, stockQty: val } : x
                              )
                            );
                          }}
                          onBlur={(e) =>
                            updateStock(row, Number(e.target.value))
                          }
                          className="h-8 w-16 rounded-lg border border-[#d6d9e0] text-center font-mono text-xs font-bold"
                        />
                        <button
                          type="button"
                          disabled={savingId === row.id}
                          onClick={() => updateStock(row, row.stockQty + 1)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#d6d9e0] hover:border-[#0b0c0e]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                        {savedId === row.id && (
                          <Check className="h-4 w-4 text-emerald-700" />
                        )}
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
