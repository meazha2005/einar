"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  IndianRupee,
  PackageCheck,
  ShoppingBag,
  Users,
} from "lucide-react";
import { formatInr } from "@/lib/format";
import { useStore } from "@/components/StoreProvider";

interface AnalyticsPayload {
  sales: {
    totalRevenueInr: number;
    todayRevenueInr: number;
    paidOrders: number;
    pendingOrders: number;
    deliveredOrders: number;
    averageOrderValueInr: number;
    unitsSold: number;
    customerCount: number;
    subscriberCount: number;
    onlineOrdersCount: number;
    onlineOrdersRevenueInr: number;
    directOrdersCount: number;
    directOrdersRevenueInr: number;
    onlineCollectionInr: number;
    cashCollectionInr: number;
    pendingPartialBalanceInr: number;
  };
  inventory: {
    totalUnits: number;
    lowStockSkus: number;
    outOfStockSkus: number;
  };
  dailySales: { day: string; orders: number; revenueInr: number }[];
  topProducts: {
    productId: number;
    skuCode: string;
    productName: string;
    unitsSold: number;
    revenueInr: number;
  }[];
  categorySales: {
    category: string;
    categoryLabel?: string;
    units: number;
    revenueInr: number;
  }[];
}

export default function AdminOverviewPage() {
  const { user, authLoading } = useStore();
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (authLoading || user?.role !== "admin") return;
    let active = true;
    fetch("/api/admin/analytics", { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json().catch(() => null);
        if (!r.ok) throw new Error(d?.error || "Could not load sales insights.");
        return d;
      })
      .then((d) => {
        if (active) {
          setErr("");
          setData(d);
        }
      })
      .catch((e) => {
        if (active) {
          setErr(e instanceof Error ? e.message : "Failed to load sales insights.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, user]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-64 animate-pulse rounded-xl bg-[#e5e7eb]" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-32 animate-pulse rounded-2xl bg-[#eceef1]"
            />
          ))}
        </div>
      </div>
    );
  }

  if (err || !data) {
    return (
      <div className="rounded-3xl border border-red-200 bg-white p-8 text-center">
        <p className="font-display text-lg font-bold text-[#0b0c0e]">
          Unable to load Sales Insights
        </p>
        <p className="mt-1 text-xs text-[#5e6470]">
          {err || "No telemetry data returned from server."}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-4 min-h-[40px] rounded-full bg-[#0d0e11] px-6 text-xs font-semibold text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  const maxDaily = Math.max(
    1,
    ...data.dailySales.map((d) => d.revenueInr)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="font-mono text-[11px] font-medium tracking-[0.2em] text-[#5e6470] uppercase">
            Live Store Telemetry
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#0b0c0e] sm:text-3xl">
            SALES INSIGHTS
          </h1>
        </div>
        <Link
          href="/admin/orders"
          className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#0d0e11] px-4 text-xs font-semibold text-white"
        >
          <span>Manage Orders</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-[#dfe2e7] bg-white p-5">
          <div className="flex items-center justify-between text-[#5e6470]">
            <span className="font-mono text-[11px] uppercase">Total Revenue</span>
            <IndianRupee className="h-4 w-4 text-[#0b0c0e]" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-[#0b0c0e]">
            {formatInr(data.sales.totalRevenueInr)}
          </p>
          <p className="mt-1 font-mono text-[11px] text-[#5e6470]">
            Today: {formatInr(data.sales.todayRevenueInr)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#dfe2e7] bg-white p-5">
          <div className="flex items-center justify-between text-[#5e6470]">
            <span className="font-mono text-[11px] uppercase">Paid Orders</span>
            <PackageCheck className="h-4 w-4 text-[#0b0c0e]" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-[#0b0c0e]">
            {data.sales.paidOrders}
          </p>
          <p className="mt-1 font-mono text-[11px] text-[#5e6470]">
            Avg Order: {formatInr(data.sales.averageOrderValueInr)} • Pending:{" "}
            {data.sales.pendingOrders}
          </p>
        </div>

        <div className="rounded-2xl border border-[#dfe2e7] bg-white p-5">
          <div className="flex items-center justify-between text-[#5e6470]">
            <span className="font-mono text-[11px] uppercase">Units Sold</span>
            <ShoppingBag className="h-4 w-4 text-[#0b0c0e]" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-[#0b0c0e]">
            {data.sales.unitsSold}
          </p>
          <p className="mt-1 font-mono text-[11px] text-[#5e6470]">
            Delivered: {data.sales.deliveredOrders} • Stock Left:{" "}
            {data.inventory.totalUnits}
          </p>
        </div>

        <Link
          href="/admin/newsletter"
          className="block rounded-2xl border border-[#dfe2e7] bg-white p-5 transition-colors hover:border-[#0b0c0e]"
        >
          <div className="flex items-center justify-between text-[#5e6470]">
            <span className="font-mono text-[11px] uppercase">Customers</span>
            <Users className="h-4 w-4 text-[#0b0c0e]" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-[#0b0c0e]">
            {data.sales.customerCount}
          </p>
          <p className="mt-1 font-mono text-[11px] text-[#5e6470]">
            Newsletter List: {data.sales.subscriberCount} emails →
          </p>
        </Link>
      </div>

      {/* Channel Split: Online Orders vs Direct Billing & Collection Mode */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-3xl border border-[#dfe2e7] bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#0b0c0e]">
              Channel Split (Online vs Direct Billing)
            </h2>
            <Link
              href="/admin/direct-billing"
              className="font-mono text-[11px] font-semibold text-[#ff4d00] hover:underline"
            >
              + New Direct Bill →
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Link
              href="/admin/orders?source=online"
              className="rounded-2xl border border-[#eceef1] bg-[#f6f7f9] p-4 transition-colors hover:border-[#0b0c0e]"
            >
              <span className="inline-flex rounded-full bg-[#0d0e11] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-white uppercase">
                Online Orders
              </span>
              <p className="mt-2.5 font-display text-2xl font-bold text-[#0b0c0e]">
                {formatInr(data.sales.onlineOrdersRevenueInr)}
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-[#5e6470]">
                {data.sales.onlineOrdersCount} storefront orders
              </p>
            </Link>

            <Link
              href="/admin/orders?source=direct"
              className="rounded-2xl border border-[#ff4d00]/25 bg-[#fff8f5] p-4 transition-colors hover:border-[#ff4d00]"
            >
              <span className="inline-flex rounded-full bg-[#ff4d00] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-white uppercase">
                Direct Billing
              </span>
              <p className="mt-2.5 font-display text-2xl font-bold text-[#0b0c0e]">
                {formatInr(data.sales.directOrdersRevenueInr)}
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-[#5e6470]">
                {data.sales.directOrdersCount} direct bills
              </p>
            </Link>
          </div>
        </div>

        <div className="rounded-3xl border border-[#dfe2e7] bg-white p-5 sm:p-6">
          <h2 className="font-display text-base font-bold text-[#0b0c0e]">
            Payment Collection Breakdown
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl bg-[#f6f7f9] p-4">
              <p className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                Online Collected
              </p>
              <p className="mt-2 font-display text-xl font-bold text-[#0b0c0e]">
                {formatInr(data.sales.onlineCollectionInr)}
              </p>
            </div>
            <div className="rounded-2xl bg-emerald-50/80 p-4">
              <p className="font-mono text-[10px] font-semibold text-emerald-800 uppercase">
                Cash Collected
              </p>
              <p className="mt-2 font-display text-xl font-bold text-emerald-950">
                {formatInr(data.sales.cashCollectionInr)}
              </p>
            </div>
            <div className="rounded-2xl bg-amber-50 p-4">
              <p className="font-mono text-[10px] font-semibold text-amber-800 uppercase">
                Partial Balance Due
              </p>
              <p className="mt-2 font-display text-xl font-bold text-amber-950">
                {formatInr(data.sales.pendingPartialBalanceInr)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Low Stock Banner if needed */}
      {(data.inventory.lowStockSkus > 0 || data.inventory.outOfStockSkus > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-3.5 text-xs text-amber-900">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Inventory Alert: {data.inventory.lowStockSkus} low-stock size SKUs
              and {data.inventory.outOfStockSkus} out-of-stock SKUs.
            </span>
          </div>
          <Link href="/admin/inventory" className="font-semibold underline">
            Review Stock →
          </Link>
        </div>
      )}

      {/* Charts & Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Daily Revenue Bar Visualization */}
        <div className="rounded-3xl border border-[#dfe2e7] bg-white p-6 lg:col-span-7">
          <h2 className="font-display text-lg font-bold text-[#0b0c0e]">
            Daily Revenue (Last 14 Days)
          </h2>
          {data.dailySales.length === 0 ? (
            <p className="mt-6 rounded-2xl border border-dashed border-[#dfe2e7] p-8 text-center text-xs text-[#5e6470]">
              No paid orders recorded in the last 14 days yet. Revenue bars will
              appear automatically once paid orders are completed.
            </p>
          ) : (
            <div className="mt-6 flex h-56 items-end gap-2 border-b border-[#eceef1] pb-2">
              {data.dailySales.map((d) => {
                const heightPct = Math.max(
                  8,
                  Math.round((d.revenueInr / maxDaily) * 100)
                );
                return (
                  <div
                    key={d.day}
                    className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                    title={`${d.day}: ${formatInr(d.revenueInr)} (${d.orders} orders)`}
                  >
                    <span className="font-mono text-[9px] text-[#5e6470]">
                      {formatInr(d.revenueInr)}
                    </span>
                    <div
                      className="w-full max-w-[36px] rounded-t-lg bg-[#0d0e11] transition-all group-hover:bg-[#3f4450]"
                      style={{ height: `${heightPct}%` }}
                    />
                    <span className="font-mono text-[9px] text-[#5e6470]">
                      {d.day.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Category Sales & Top Selling */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-3xl border border-[#dfe2e7] bg-white p-6">
            <h2 className="font-display text-lg font-bold text-[#0b0c0e]">
              Sales by Category
            </h2>
            <div className="mt-4 space-y-3">
              {data.categorySales.map((cat) => (
                <div
                  key={cat.category}
                  className="flex items-center justify-between rounded-xl bg-[#f6f7f9] px-4 py-3 text-xs"
                >
                  <div>
                    <p className="font-mono font-bold uppercase text-[#0b0c0e]">
                      {cat.categoryLabel || cat.category}
                    </p>
                    <p className="text-[#5e6470]">{cat.units} units sold</p>
                  </div>
                  <span className="font-display text-base font-bold text-[#0b0c0e]">
                    {formatInr(cat.revenueInr)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-[#dfe2e7] bg-white p-6">
            <h2 className="font-display text-lg font-bold text-[#0b0c0e]">
              Top Selling Tees
            </h2>
            {data.topProducts.length === 0 ? (
              <p className="mt-3 text-xs text-[#5e6470]">
                No paid orders yet.
              </p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {data.topProducts.map((tp) => (
                  <div
                    key={tp.productId}
                    className="flex items-center justify-between border-b border-[#eceef1] pb-2.5 text-xs last:border-none"
                  >
                    <div>
                      <p className="font-semibold text-[#0b0c0e]">
                        {tp.productName}
                      </p>
                      <p className="font-mono text-[10px] text-[#5e6470]">
                        {tp.skuCode} • {tp.unitsSold} sold
                      </p>
                    </div>
                    <span className="font-mono font-bold text-[#0b0c0e]">
                      {formatInr(tp.revenueInr)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
