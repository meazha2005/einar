"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, X } from "lucide-react";
import { useMotionSettings } from "@/components/MotionProvider";

export interface OfferPopupData {
  id: number;
  isActive: boolean;
  title: string;
  imageUrl: string;
  redirectUrl: string;
  updatedAt: string;
}

function isNextImageConfigured(src: string): boolean {
  if (src.startsWith("/")) return true;
  try {
    const parsed = new URL(src);
    return (
      parsed.protocol === "https:" &&
      (parsed.hostname === "ztoitech.com" ||
        parsed.hostname === "www.ztoitech.com") &&
      parsed.pathname.startsWith("/einar/")
    );
  } catch {
    return false;
  }
}

export function HomeOfferPopup({ popup }: { popup: OfferPopupData }) {
  const { motionMode } = useMotionSettings();
  const [open, setOpen] = useState(false);

  const dismissKey = `einar_offer_popup_${popup.updatedAt}`;

  useEffect(() => {
    if (!popup.isActive || !popup.imageUrl) return;
    try {
      if (sessionStorage.getItem(dismissKey) === "1") return;
    } catch {
      // ignore storage access issues
    }
    const timer = window.setTimeout(() => setOpen(true), 550);
    return () => window.clearTimeout(timer);
  }, [popup.isActive, popup.imageUrl, dismissKey]);

  const handleClose = () => {
    setOpen(false);
    try {
      sessionStorage.setItem(dismissKey, "1");
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        try {
          sessionStorage.setItem(dismissKey, "1");
        } catch {
          // ignore storage errors
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, dismissKey]);

  if (!popup.isActive || !popup.imageUrl) return null;

  const isExternal = /^https?:\/\//i.test(popup.redirectUrl);
  const useUnoptimized = !isNextImageConfigured(popup.imageUrl);
  const duration = motionMode === "off" ? 0 : 0.25;

  const bannerContent = (
    <div className="group block cursor-pointer">
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#eceef1]">
        <Image
          src={popup.imageUrl}
          alt={popup.title || "EINAR Offer Banner"}
          fill
          unoptimized={useUnoptimized}
          sizes="(max-width: 639px) 92vw, 520px"
          className="object-cover transition-transform duration-500 group-hover:scale-[1.02]"
        />
      </div>

      <div className="flex items-center justify-between gap-3 bg-white px-5 py-4 sm:px-6">
        <div className="min-w-0">
          <span className="font-mono text-[10px] font-medium tracking-[0.18em] text-[#5e6470] uppercase">
            EINAR™ Offer
          </span>
          {popup.title && (
            <h2 className="mt-0.5 truncate font-display text-base font-bold text-[#0b0c0e] sm:text-lg">
              {popup.title}
            </h2>
          )}
        </div>
        <span className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full bg-[#0d0e11] px-4 text-xs font-semibold tracking-wider text-white uppercase">
          <span>Explore</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </div>
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={handleClose}
            className="absolute inset-0 bg-[#0b0c0e]/60 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, scale: motionMode === "off" ? 1 : 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: motionMode === "off" ? 1 : 0.95, y: 12 }}
            transition={{ duration }}
            role="dialog"
            aria-modal="true"
            aria-label={popup.title || "Special Offer"}
            className="relative z-10 max-h-[90dvh] w-full max-w-lg overflow-hidden rounded-3xl border border-[#dfe2e7] bg-white shadow-2xl"
          >
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close offer popup"
              className="absolute top-3 right-3 z-20 flex h-10 w-10 items-center justify-center rounded-full border border-[#dfe2e7] bg-white/95 text-[#0b0c0e] shadow-md transition-colors hover:bg-[#0d0e11] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            {isExternal ? (
              <a
                href={popup.redirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleClose}
              >
                {bannerContent}
              </a>
            ) : (
              <Link href={popup.redirectUrl || "/shop"} onClick={handleClose}>
                {bannerContent}
              </Link>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
