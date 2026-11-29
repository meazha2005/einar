"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, WifiOff } from "lucide-react";

export function DatabaseRetryNotice({
  title = "Database temporarily busy",
  message = "We could not reach the product database right now. Please check your internet connection and retry.",
}: {
  title?: string;
  message?: string;
}) {
  const router = useRouter();

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <div className="rounded-3xl border border-[#dfe2e7] bg-white p-8 text-center shadow-xs">
        <WifiOff className="mx-auto h-9 w-9 text-[#5e6470]" />
        <h2 className="mt-4 font-display text-xl font-bold text-[#0b0c0e]">
          {title}
        </h2>
        <p className="mt-2 text-sm text-[#5e6470]">{message}</p>
        <button
          type="button"
          onClick={() => router.refresh()}
          className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#0d0e11] px-6 text-xs font-semibold tracking-wider text-white uppercase hover:bg-[#262930]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Retry Connection</span>
        </button>
      </div>
    </div>
  );
}
