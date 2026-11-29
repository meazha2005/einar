import React, { Suspense } from "react";
import { notFound, unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import {
  getProductBySlug,
  listProducts,
  type ProductRecord,
} from "@/lib/products";
import { ProductDetailClient } from "@/components/ProductDetailClient";
import { DatabaseRetryNotice } from "@/components/DatabaseRetryNotice";

async function ProductContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const { slug } = await params;

  let product: ProductRecord | null = null;
  let related: ProductRecord[] = [];
  let dbUnavailable = false;

  try {
    product = await getProductBySlug(slug);
    if (product) {
      const all = await listProducts();
      related = all.filter((p) => p.id !== product!.id).slice(0, 3);
    }
  } catch (err) {
    unstable_rethrow(err);
    console.error("Product detail DB error:", err);
    dbUnavailable = true;
  }

  if (dbUnavailable) {
    return (
      <DatabaseRetryNotice
        title="Could not load product details"
        message="Database connection timed out. Click below to reload this product."
      />
    );
  }

  if (!product) {
    notFound();
  }

  return <ProductDetailClient product={product} related={related} />;
}

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
            <div className="aspect-[3/4] animate-pulse rounded-3xl bg-[#eceef1]" />
            <div className="h-96 animate-pulse rounded-3xl bg-[#eceef1]" />
          </div>
        </div>
      }
    >
      <ProductContent params={params} />
    </Suspense>
  );
}
