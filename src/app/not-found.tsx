import React from "react";
import Link from "next/link";

export default function NotFoundPage() {
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-10rem)] max-w-lg items-center px-4 py-16">
      <div className="w-full rounded-3xl border border-[#dfe2e7] bg-white p-8 text-center shadow-xs">
        <span className="font-mono text-xs font-semibold tracking-widest text-[#5e6470] uppercase">
          404 // Page Not Found
        </span>
        <h1 className="mt-2 font-display text-3xl font-bold text-[#0b0c0e]">
          PAGE NOT FOUND
        </h1>
        <p className="mt-2 text-sm text-[#454a54]">
          The product or page you are looking for may have moved or been
          archived.
        </p>
        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Link
            href="/shop"
            className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#0d0e11] px-6 text-xs font-semibold tracking-wider text-white uppercase"
          >
            Browse T-Shirts
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#d6d9e0] bg-[#f6f7f9] px-6 text-xs font-semibold tracking-wider text-[#0b0c0e] uppercase"
          >
            Home Page
          </Link>
        </div>
      </div>
    </div>
  );
}
