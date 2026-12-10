"use client";

import React from "react";
import {
  formatInr,
  getProductDiscount,
  parseProductTags,
} from "@/lib/format";

interface ProductPriceProps {
  priceInr: number;
  compareAtInr?: number | null;
  variant?: "card" | "modal" | "detail";
}

export function ProductPrice({
  priceInr,
  compareAtInr,
  variant = "card",
}: ProductPriceProps) {
  const discount = getProductDiscount(priceInr, compareAtInr);

  if (variant === "detail") {
    return (
      <div className="mt-4 flex flex-wrap items-baseline gap-3">
        <span className="font-display text-3xl font-bold text-[#0b0c0e]">
          {formatInr(discount.offerPriceInr)}
        </span>
        {discount.hasDiscount && discount.originalPriceInr && (
          <>
            <span className="font-mono text-sm text-[#888f9c] line-through">
              {formatInr(discount.originalPriceInr)}
            </span>
            <span className="rounded-full bg-[#ff4d00]/12 px-2.5 py-1 font-mono text-xs font-bold text-[#ff4d00] uppercase">
              {discount.discountPercent}% OFF • Save{" "}
              {formatInr(discount.savingsInr)}
            </span>
          </>
        )}
        <span className="font-mono text-xs text-[#5e6470]">
          (Inclusive of all taxes)
        </span>
      </div>
    );
  }

  if (variant === "modal") {
    return (
      <div className="mt-1.5 flex flex-wrap items-baseline gap-2.5">
        <span className="font-display text-xl font-bold text-[#0b0c0e]">
          {formatInr(discount.offerPriceInr)}
        </span>
        {discount.hasDiscount && discount.originalPriceInr && (
          <>
            <span className="font-mono text-xs text-[#888f9c] line-through">
              {formatInr(discount.originalPriceInr)}
            </span>
            <span className="rounded-full bg-[#ff4d00]/12 px-2 py-0.5 font-mono text-[10px] font-bold text-[#ff4d00] uppercase">
              {discount.discountPercent}% OFF
            </span>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="mt-1 flex flex-wrap items-baseline gap-1.5 sm:gap-2">
      <span className="font-display text-xs font-bold text-[#0b0c0e] sm:text-base">
        {formatInr(discount.offerPriceInr)}
      </span>
      {discount.hasDiscount && discount.originalPriceInr && (
        <>
          <span className="font-mono text-[10px] text-[#888f9c] line-through sm:text-xs">
            {formatInr(discount.originalPriceInr)}
          </span>
          <span className="rounded-full bg-[#ff4d00]/12 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#ff4d00] uppercase sm:px-2 sm:text-[10px]">
            {discount.discountPercent}% OFF
          </span>
        </>
      )}
    </div>
  );
}

interface ProductTagPillsProps {
  badge?: string | null;
  className?: string;
}

export function ProductTagPills({
  badge,
  className = "",
}: ProductTagPillsProps) {
  const tags = parseProductTags(badge);
  if (tags.length === 0) return null;

  return (
    <div className={`flex flex-wrap items-center gap-1 ${className}`}>
      {tags.map((tag) => (
        <span
          key={tag}
          className="rounded-full bg-[#0d0e11]/92 px-2 py-0.5 font-mono text-[9px] font-semibold tracking-wider text-white uppercase backdrop-blur-xs sm:px-2.5 sm:py-1 sm:text-[10px]"
        >
          {tag}
        </span>
      ))}
    </div>
  );
}
