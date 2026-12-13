import React, { Suspense } from "react";
import { connection } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { listProducts, type ProductRecord } from "@/lib/products";
import { getCategoryLabelMap } from "@/lib/categories";
import { ShopClient } from "@/components/ShopClient";
import { DatabaseRetryNotice } from "@/components/DatabaseRetryNotice";

async function ShopContent() {
  await connection();
  let products: ProductRecord[] = [];
  let categoryLabels: Record<string, string> = {};
  let dbUnavailable = false;
  try {
    [products, categoryLabels] = await Promise.all([
      listProducts(),
      getCategoryLabelMap(),
    ]);
  } catch (err) {
    unstable_rethrow(err);
    console.error("Shop DB error:", err);
    dbUnavailable = true;
  }

  if (dbUnavailable) {
    return (
      <DatabaseRetryNotice
        title="Could not load T-Shirts"
        message="Database connection timed out. Please check your network and retry."
      />
    );
  }

  return (
    <ShopClient initialProducts={products} categoryLabels={categoryLabels} />
  );
}

export default function ShopPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="h-10 w-60 animate-pulse rounded-lg bg-[#e5e7eb]" />
          <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="aspect-[3/4] animate-pulse rounded-2xl bg-[#eceef1]"
              />
            ))}
          </div>
        </div>
      }
    >
      <ShopContent />
    </Suspense>
  );
}
