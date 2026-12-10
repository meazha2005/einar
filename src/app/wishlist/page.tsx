"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, Heart, Plus, Trash2 } from "lucide-react";
import { useStore } from "@/components/StoreProvider";
import { ProductPrice, ProductTagPills } from "@/components/ProductPrice";

export default function WishlistPage() {
  const { wishlistProducts, toggleWishlist, addToCart } = useStore();
  const [chosenSizes, setChosenSizes] = useState<Record<number, string>>({});
  const [movedId, setMovedId] = useState<number | null>(null);

  const handleMoveToBag = async (product: (typeof wishlistProducts)[number]) => {
    const size =
      chosenSizes[product.id] ??
      product.inventory.find((i) => i.stockQty > 0)?.sizeCode ??
      "L";
    const res = await addToCart(product, size, 1);
    if (!res.ok) return;
    setMovedId(product.id);
    window.setTimeout(() => setMovedId(null), 1200);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-[#dfe2e7] pb-6">
        <span className="font-mono text-[11px] font-medium tracking-[0.2em] text-[#5e6470] uppercase">
          Saved Items
        </span>
        <h1 className="mt-1 font-display text-3xl font-bold text-[#0b0c0e]">
          YOUR WISHLIST ({wishlistProducts.length})
        </h1>
      </div>

      {wishlistProducts.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-dashed border-[#cfd3db] bg-white p-12 text-center">
          <Heart className="mx-auto h-10 w-10 text-[#888f9c]" />
          <h2 className="mt-4 font-display text-xl font-bold text-[#0b0c0e]">
            No favourites saved yet
          </h2>
          <p className="mt-2 text-sm text-[#5e6470]">
            Tap the heart icon on any EINAR t-shirt to save it here for later.
          </p>
          <Link
            href="/shop"
            className="mt-6 inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#0d0e11] px-7 text-xs font-semibold tracking-wider text-white uppercase"
          >
            <span>Explore T-Shirts</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
          {wishlistProducts.map((product) => {
            const size =
              chosenSizes[product.id] ??
              product.inventory.find((i) => i.stockQty > 0)?.sizeCode ??
              "L";
            const isMoved = movedId === product.id;

            return (
              <article
                key={product.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-[#dfe2e7] bg-white"
              >
                <div className="relative aspect-[3/4] bg-[#f1f2f5]">
                  <Link
                    href={`/products/${product.slug}`}
                    className="relative block h-full w-full"
                  >
                    <Image
                      src={product.primaryImage}
                      alt={product.name}
                      fill
                      sizes="(max-width: 767px) 50vw, (max-width: 1023px) 33vw, 25vw"
                      className="object-cover"
                    />
                  </Link>
                  <ProductTagPills
                    badge={product.badge}
                    className="absolute top-3 left-3 right-12"
                  />
                  <button
                    type="button"
                    onClick={() => toggleWishlist(product)}
                    aria-label="Remove from wishlist"
                    className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full border border-[#d6d9e0] bg-white/95 text-[#0b0c0e] hover:bg-[#0d0e11] hover:text-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex flex-1 flex-col justify-between p-3 sm:p-4">
                  <div>
                    <Link
                      href={`/products/${product.slug}`}
                      className="block truncate font-display text-sm font-bold text-[#0b0c0e] hover:underline sm:text-base"
                    >
                      {product.name}
                    </Link>
                    <ProductPrice
                      priceInr={product.priceInr}
                      compareAtInr={product.compareAtInr}
                      variant="card"
                    />
                  </div>

                  <div className="mt-3">
                    <div className="grid grid-cols-5 gap-1">
                      {product.sizes.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() =>
                            setChosenSizes((prev) => ({
                              ...prev,
                              [product.id]: s,
                            }))
                          }
                          className={`min-h-[30px] rounded-md font-mono text-[10px] font-medium ${
                            size === s
                              ? "bg-[#0d0e11] text-white"
                              : "bg-[#f2f3f5] text-[#262930]"
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleMoveToBag(product)}
                      className="mt-2.5 flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#0d0e11] text-[11px] font-semibold tracking-wider text-white uppercase hover:bg-[#262930]"
                    >
                      {isMoved ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Added ({size})</span>
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" />
                          <span>Move to Bag ({size})</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
