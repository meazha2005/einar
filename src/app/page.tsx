import React, { Suspense } from "react";
import { connection } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { HeroSection } from "@/components/HeroSection";
import { BrandTicker } from "@/components/BrandTicker";
import { CollectionSection } from "@/components/CollectionSection";
import { PhilosophySection } from "@/components/PhilosophySection";
import { CraftSection } from "@/components/CraftSection";
import { LookbookSection } from "@/components/LookbookSection";
import { DatabaseRetryNotice } from "@/components/DatabaseRetryNotice";
import { HomeOfferPopup } from "@/components/HomeOfferPopup";
import { listProducts, type ProductRecord } from "@/lib/products";
import { getHomePopupConfig } from "@/lib/popup";

async function HomeOfferPopupLoader() {
  await connection();
  let popup = null;
  try {
    popup = await getHomePopupConfig();
  } catch (err) {
    unstable_rethrow(err);
    return null;
  }
  if (!popup?.isActive || !popup.imageUrl) {
    return null;
  }
  return <HomeOfferPopup popup={popup} />;
}

async function FeaturedCollectionLoader() {
  await connection();
  let products: ProductRecord[] = [];
  let dbUnavailable = false;
  try {
    products = await listProducts({ featuredOnly: true });
  } catch (err) {
    unstable_rethrow(err);
    console.error("Home featured collection DB error:", err);
    dbUnavailable = true;
  }

  if (dbUnavailable) {
    return (
      <section
        id="collection"
        className="border-b border-[#dfe2e7] bg-[#f6f7f9] py-8"
      >
        <DatabaseRetryNotice
          title="Loading T-Shirt Collection"
          message="The store database took too long to respond. Click below to retry."
        />
      </section>
    );
  }

  return <CollectionSection products={products} />;
}

function CollectionSkeleton() {
  return (
    <section
      id="collection"
      className="border-b border-[#dfe2e7] bg-[#f6f7f9] py-16"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="h-8 w-56 animate-pulse rounded-lg bg-[#e5e7eb]" />
        <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-6">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="aspect-[3/4] animate-pulse rounded-2xl bg-[#eceef1]"
            />
          ))}
        </div>
      </div>
    </section>
  );
}

export default function HomePage() {
  return (
    <main className="bg-[#f6f7f9] text-[#0b0c0e]">
      <Suspense fallback={null}>
        <HomeOfferPopupLoader />
      </Suspense>

      <div className="flex min-h-[calc(100dvh-4rem)] flex-col sm:min-h-[calc(100dvh-4.5rem)] lg:h-[calc(100dvh-4.5rem)] lg:max-h-[940px]">
        <HeroSection />
        <BrandTicker />
      </div>

      <Suspense fallback={<CollectionSkeleton />}>
        <FeaturedCollectionLoader />
      </Suspense>

      <PhilosophySection />
      <CraftSection />
      <LookbookSection />
    </main>
  );
}
