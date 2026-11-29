"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Application error:", error);
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-10rem)] max-w-lg items-center px-4 py-16">
      <div className="w-full rounded-3xl border border-[#dfe2e7] bg-white p-8 text-center shadow-xs">
        <span className="font-mono text-[11px] font-semibold tracking-widest text-[#5e6470] uppercase">
          Temporary Issue
        </span>
        <h1 className="mt-2 font-display text-2xl font-bold text-[#0b0c0e]">
          SOMETHING WENT WRONG
        </h1>
        <p className="mt-2 text-sm text-[#454a54]">
          A connection or page error occurred. Please retry or return to the
          home page.
        </p>
        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#0d0e11] px-6 text-xs font-semibold tracking-wider text-white uppercase"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Try Again</span>
          </button>
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#d6d9e0] bg-[#f6f7f9] px-6 text-xs font-semibold tracking-wider text-[#0b0c0e] uppercase"
          >
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
