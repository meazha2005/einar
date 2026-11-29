"use client";

import React, { useEffect, useState } from "react";
import { Eye, Heart, MousePointerClick, ShoppingBag } from "lucide-react";
import { formatInr } from "@/lib/format";
import { useStore } from "@/components/StoreProvider";

interface WebAnalyticsPayload {
  website: {
    pageViews: number;
    uniqueSessions: number;
    productViews: number;
    productClicks: number;
    addToCart: number;
    wishlistEvents: number;
    checkoutStarts: number;
    purchases: number;
  };
  topPages: { pagePath: string; views: number; visitors: number }[];
  productInterest: {
    id: number;
    skuCode: string;
    name: string;
    colourName: string;
    priceInr: number;
    interactions: number;
    cartAdds: number;
    wishlistSaves: number;
    activeCartUnits: number;
  }[];
  topSearches: { term: string; searches: number }[];
}

export default function AdminAnalyticsPage() {
  const { user, authLoading } = useStore();
  const [data, setData] = useState<WebAnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading || user?.role !== "admin") return;
    let active = true;
    fetch("/api/admin/analytics", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active) setData(d);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, user]);

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-64 animate-pulse rounded-xl bg-[#e5e7eb]" />
        <div className="h-72 animate-pulse rounded-3xl bg-[#eceef1]" />
      </div>
    );
  }

  const w = data.website;
  const funnelSteps = [
    { label: "Page Visits", count: w.pageViews },
    { label: "Product Views & Clicks", count: w.productViews + w.productClicks },
    { label: "Added to Bag", count: w.addToCart },
    { label: "Checkout Started", count: w.checkoutStarts },
    { label: "Completed Purchases", count: w.purchases },
  ];
  const funnelMax = Math.max(1, ...funnelSteps.map((s) => s.count));

  return (
    <div className="space-y-6">
      <div>
        <span className="font-mono text-[11px] font-medium tracking-[0.2em] text-[#5e6470] uppercase">
          Customer Behaviour & Traffic
        </span>
        <h1 className="mt-1 font-display text-2xl font-bold text-[#0b0c0e] sm:text-3xl">
          WEBSITE & CUSTOMER ANALYTICS
        </h1>
      </div>

      {/* Interaction KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-[#dfe2e7] bg-white p-5">
          <div className="flex items-center justify-between text-[#5e6470]">
            <span className="font-mono text-[11px] uppercase">Page Visits</span>
            <Eye className="h-4 w-4 text-[#0b0c0e]" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-[#0b0c0e]">
            {w.pageViews}
          </p>
          <p className="mt-1 font-mono text-[11px] text-[#5e6470]">
            Unique Sessions: {w.uniqueSessions}
          </p>
        </div>

        <div className="rounded-2xl border border-[#dfe2e7] bg-white p-5">
          <div className="flex items-center justify-between text-[#5e6470]">
            <span className="font-mono text-[11px] uppercase">
              Product Clicks & Views
            </span>
            <MousePointerClick className="h-4 w-4 text-[#0b0c0e]" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-[#0b0c0e]">
            {w.productClicks + w.productViews}
          </p>
          <p className="mt-1 font-mono text-[11px] text-[#5e6470]">
            Clicks: {w.productClicks} • Detail Views: {w.productViews}
          </p>
        </div>

        <div className="rounded-2xl border border-[#dfe2e7] bg-white p-5">
          <div className="flex items-center justify-between text-[#5e6470]">
            <span className="font-mono text-[11px] uppercase">
              Cart Interactions
            </span>
            <ShoppingBag className="h-4 w-4 text-[#0b0c0e]" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-[#0b0c0e]">
            {w.addToCart}
          </p>
          <p className="mt-1 font-mono text-[11px] text-[#5e6470]">
            Checkouts Started: {w.checkoutStarts}
          </p>
        </div>

        <div className="rounded-2xl border border-[#dfe2e7] bg-white p-5">
          <div className="flex items-center justify-between text-[#5e6470]">
            <span className="font-mono text-[11px] uppercase">
              Wishlist Interest
            </span>
            <Heart className="h-4 w-4 text-[#0b0c0e]" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-[#0b0c0e]">
            {w.wishlistEvents}
          </p>
          <p className="mt-1 font-mono text-[11px] text-[#5e6470]">
            Completed Purchases: {w.purchases}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Shopping Behaviour Funnel */}
        <div className="rounded-3xl border border-[#dfe2e7] bg-white p-6 lg:col-span-6">
          <h2 className="font-display text-lg font-bold text-[#0b0c0e]">
            Shopping Behaviour Funnel
          </h2>
          <div className="mt-5 space-y-4">
            {funnelSteps.map((step) => {
              const pct = Math.max(4, Math.round((step.count / funnelMax) * 100));
              return (
                <div key={step.label}>
                  <div className="mb-1 flex justify-between text-xs font-semibold">
                    <span>{step.label}</span>
                    <span className="font-mono">{step.count}</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#eceef1]">
                    <div
                      className="h-full rounded-full bg-[#0d0e11]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Most Visited Pages + Search Terms */}
        <div className="space-y-6 lg:col-span-6">
          <div className="rounded-3xl border border-[#dfe2e7] bg-white p-6">
            <h2 className="font-display text-lg font-bold text-[#0b0c0e]">
              Most Visited Pages
            </h2>
            {data.topPages.length === 0 ? (
              <p className="mt-3 text-xs text-[#5e6470]">
                Page visits appear live as visitors browse the storefront.
              </p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {data.topPages.map((pg) => (
                  <div
                    key={pg.pagePath}
                    className="flex items-center justify-between rounded-xl bg-[#f6f7f9] px-4 py-2.5 text-xs"
                  >
                    <span className="font-mono font-semibold text-[#0b0c0e]">
                      {pg.pagePath}
                    </span>
                    <span className="font-mono text-[#5e6470]">
                      {pg.views} views ({pg.visitors} sessions)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-3xl border border-[#dfe2e7] bg-white p-6">
            <h2 className="font-display text-lg font-bold text-[#0b0c0e]">
              Top Customer Search Queries
            </h2>
            {data.topSearches.length === 0 ? (
              <p className="mt-3 text-xs text-[#5e6470]">
                No searches logged yet.
              </p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                {data.topSearches.map((s) => (
                  <span
                    key={s.term}
                    className="rounded-full border border-[#dfe2e7] bg-[#f6f7f9] px-3 py-1 font-mono text-xs"
                  >
                    {s.term} ({s.searches})
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Product Popularity & Interest Table */}
      <div className="overflow-hidden rounded-3xl border border-[#dfe2e7] bg-white">
        <div className="border-b border-[#eceef1] px-6 py-4">
          <h2 className="font-display text-lg font-bold text-[#0b0c0e]">
            Popular Products & Customer Interests
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#dfe2e7] bg-[#f6f7f9] font-mono text-[10px] uppercase text-[#5e6470]">
                <th className="px-5 py-3.5">Product</th>
                <th className="px-5 py-3.5 text-right">Price</th>
                <th className="px-5 py-3.5 text-center">Clicks & Views</th>
                <th className="px-5 py-3.5 text-center">Cart Adds</th>
                <th className="px-5 py-3.5 text-center">Saved in Wishlists</th>
                <th className="px-5 py-3.5 text-center">Active Bag Units</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eceef1]">
              {data.productInterest.map((p) => (
                <tr key={p.id}>
                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-[#0b0c0e]">{p.name}</p>
                    <p className="font-mono text-[11px] text-[#5e6470]">
                      {p.skuCode} • {p.colourName}
                    </p>
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono font-semibold">
                    {formatInr(p.priceInr)}
                  </td>
                  <td className="px-5 py-3.5 text-center font-mono">
                    {p.interactions}
                  </td>
                  <td className="px-5 py-3.5 text-center font-mono">
                    {p.cartAdds}
                  </td>
                  <td className="px-5 py-3.5 text-center font-mono">
                    {p.wishlistSaves}
                  </td>
                  <td className="px-5 py-3.5 text-center font-mono font-bold">
                    {p.activeCartUnits}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
