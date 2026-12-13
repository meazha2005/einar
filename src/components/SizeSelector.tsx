"use client";

import React from "react";

interface SizeInventoryItem {
  sizeCode: string;
  stockQty: number;
}

interface SizeSelectorProps {
  sizes: string[];
  inventory: SizeInventoryItem[];
  selectedSize: string;
  onSelect: (size: string) => void;
  ariaLabel?: string;
  variant?: "card" | "modal" | "detail";
}

const VARIANT_CLASSES: Record<
  NonNullable<SizeSelectorProps["variant"]>,
  {
    grid: string;
    button: string;
    available: string;
    label: string;
  }
> = {
  card: {
    grid: "grid grid-cols-5 items-start gap-x-1 gap-y-2 sm:gap-x-1.5 sm:gap-y-2.5",
    button: "min-h-[30px] rounded-md text-[10px] sm:min-h-[36px] sm:rounded-lg sm:text-[11px]",
    available: "border border-transparent bg-[#f2f3f5] text-[#262930] hover:bg-[#e5e7eb]",
    label: "mt-1 whitespace-nowrap text-center font-sans text-[8.5px] font-semibold leading-tight tracking-tight text-[#ff4d00] sm:text-[10px]",
  },
  modal: {
    grid: "grid grid-cols-5 items-start gap-x-2 gap-y-2.5",
    button: "min-h-[42px] rounded-xl text-xs",
    available: "border border-[#d6d9e0] bg-white text-[#0b0c0e] hover:border-[#0b0c0e]",
    label: "mt-1 whitespace-nowrap text-center font-sans text-[10px] font-semibold leading-tight text-[#ff4d00]",
  },
  detail: {
    grid: "grid grid-cols-5 items-start gap-x-2 gap-y-3",
    button: "min-h-[46px] rounded-xl text-sm",
    available: "border border-[#d6d9e0] bg-white text-[#0b0c0e] hover:border-[#0b0c0e]",
    label: "mt-1 whitespace-nowrap text-center font-sans text-[11px] font-semibold leading-tight text-[#ff4d00]",
  },
};

export function SizeSelector({
  sizes,
  inventory,
  selectedSize,
  onSelect,
  ariaLabel,
  variant = "card",
}: SizeSelectorProps) {
  const styles = VARIANT_CLASSES[variant];

  return (
    <div className={styles.grid} role="group" aria-label={ariaLabel}>
      {sizes.map((size) => {
        const stockQty =
          inventory.find((item) => item.sizeCode === size)?.stockQty ?? 0;
        const active = selectedSize === size;
        const isOutOfStock = stockQty <= 0;
        const isLowStock = stockQty > 0 && stockQty <= 10;

        return (
          <div key={size} className="flex flex-col items-center">
            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => onSelect(size)}
              className={`relative w-full overflow-hidden font-mono font-semibold transition-all ${styles.button} ${
                isOutOfStock
                  ? "cursor-not-allowed border border-[#d6d9e0] bg-[#f8f9fb] text-[#9ea3ab]"
                  : active
                    ? "border border-[#0d0e11] bg-[#0d0e11] text-white shadow-xs"
                    : styles.available
              }`}
            >
              <span>{size}</span>
              {isOutOfStock && (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-0 h-full w-full text-[#b9c0cc]"
                >
                  <line
                    x1="8"
                    y1="92"
                    x2="92"
                    y2="8"
                    stroke="currentColor"
                    strokeWidth="2.5"
                  />
                </svg>
              )}
            </button>
            {isLowStock && <span className={styles.label}>{stockQty} Left</span>}
          </div>
        );
      })}
    </div>
  );
}
