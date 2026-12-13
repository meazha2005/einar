"use client";

import React, { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowDownRight,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Layers,
  ShieldCheck,
  Truck,
} from "lucide-react";
import type { HeroBannerRecord } from "@/lib/heroBanners";
import { isNextImageConfigured } from "@/lib/format";
import { useMotionSettings } from "./MotionProvider";

interface HeroSectionProps {
  initialBanners?: HeroBannerRecord[];
}

const FALLBACK_BANNER: HeroBannerRecord = {
  id: 0,
  title: "Monolith Drop 01 // The One Warrior",
  imageUrl: "/images/hero-warrior-tee.jpg",
  redirectUrl: "/shop",
  sortOrder: 1,
  isActive: true,
  createdAt: "",
  updatedAt: "",
};

export function HeroSection({ initialBanners = [] }: HeroSectionProps) {
  const { motionMode, scrollToSection } = useMotionSettings();
  const [fetchedBanners, setFetchedBanners] = useState<HeroBannerRecord[] | null>(
    null
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [interactionTick, setInteractionTick] = useState(0);

  const animateAny = motionMode !== "off";

  useEffect(() => {
    let active = true;
    fetch("/api/hero-banners", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.banners)) {
          setFetchedBanners(data.banners);
        }
      })
      .catch(() => {
        // retain SSR banners on transient error
      });
    return () => {
      active = false;
    };
  }, [initialBanners]);

  const rawSlides = fetchedBanners ?? initialBanners;
  const slides = rawSlides.length > 0 ? rawSlides : [FALLBACK_BANNER];
  const safeIndex = activeIndex % slides.length;
  const currentSlide = slides[safeIndex];

  const goToPrev = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
      setInteractionTick((t) => t + 1);
    },
    [slides.length]
  );

  const goToNext = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setActiveIndex((prev) => (prev + 1) % slides.length);
      setInteractionTick((t) => t + 1);
    },
    [slides.length]
  );

  const goToSlide = useCallback((idx: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setActiveIndex(idx);
    setInteractionTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [slides.length, interactionTick]);

  const isExternal = /^https?:\/\//i.test(currentSlide.redirectUrl);

  const bannerFrame = (
    <div className="group relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-[#dfe2e7] bg-[#eceef1] shadow-[0_24px_60px_-28px_rgba(11,12,14,0.28)] sm:rounded-3xl lg:aspect-[4/3]">
      <div
        className="flex h-full w-full transition-transform duration-700 ease-out"
        style={{ transform: `translateX(-${safeIndex * 100}%)` }}
      >
        {slides.map((slide, idx) => (
          <div
            key={`${slide.id}-${idx}`}
            className="relative h-full w-full shrink-0"
          >
            <Image
              src={slide.imageUrl}
              alt={slide.title || `EINAR banner ${idx + 1}`}
              fill
              priority={idx === 0}
              unoptimized={!isNextImageConfigured(slide.imageUrl)}
              sizes="(max-width: 1023px) 100vw, 50vw"
              className="object-cover object-center transition-transform duration-700 group-hover:scale-[1.02]"
            />
          </div>
        ))}
      </div>

      {/* Left & Right Navigation Arrows */}
      {slides.length > 1 && (
        <>
          <button
            type="button"
            onClick={goToPrev}
            aria-label="Previous hero banner"
            className="absolute top-1/2 left-3 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-[#d6d9e0] bg-white/90 text-[#0b0c0e] shadow-md backdrop-blur-xs transition-all hover:bg-[#0d0e11] hover:text-white active:scale-95 sm:left-4 sm:h-10 sm:w-10"
          >
            <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" />
          </button>
          <button
            type="button"
            onClick={goToNext}
            aria-label="Next hero banner"
            className="absolute top-1/2 right-3 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-[#d6d9e0] bg-white/90 text-[#0b0c0e] shadow-md backdrop-blur-xs transition-all hover:bg-[#0d0e11] hover:text-white active:scale-95 sm:right-4 sm:h-10 sm:w-10"
          >
            <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5" />
          </button>
        </>
      )}

      {/* Slide Dots Indicator */}
      {slides.length > 1 && (
        <div
          className={`absolute right-3 z-20 flex items-center gap-1.5 rounded-full bg-[#0b0c0e]/45 px-2.5 py-1.5 backdrop-blur-xs sm:right-4 ${
            currentSlide.title ? "top-3 sm:top-4" : "bottom-3 sm:bottom-4"
          }`}
        >
          {slides.map((slide, idx) => (
            <button
              key={`dot-${slide.id}-${idx}`}
              type="button"
              onClick={(e) => goToSlide(idx, e)}
              aria-label={`View banner ${idx + 1}`}
              className={`h-1.5 rounded-full transition-all ${
                safeIndex === idx
                  ? "w-5 bg-white"
                  : "w-1.5 bg-white/55 hover:bg-white/85"
              }`}
            />
          ))}
        </div>
      )}

      {/* Optional Banner Caption + CTA Pill */}
      {currentSlide.title && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-3 bg-gradient-to-t from-[#0b0c0e]/85 via-[#0b0c0e]/40 to-transparent px-4 pt-12 pb-4 text-white sm:px-6 sm:pb-5">
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-bold tracking-tight sm:text-lg">
              {currentSlide.title}
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 font-mono text-[10px] font-semibold tracking-wider text-[#0b0c0e] uppercase shadow-sm transition-transform duration-300 group-hover:translate-x-0.5 sm:px-4 sm:py-2 sm:text-[11px]">
            <span>Explore</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </div>
      )}
    </div>
  );

  return (
    <section
      id="top"
      className="relative flex w-full flex-1 items-center overflow-hidden border-b border-[#dfe2e7] bg-[#f4f5f7]"
    >
      {/* Subtle architectural background grid on light canvas */}
      <div
        aria-hidden="true"
        className="bg-studio-grid pointer-events-none absolute inset-0 z-0 opacity-75"
      />

      <div className="relative z-10 mx-auto w-full max-w-7xl px-4 py-5 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
        <div className="grid grid-cols-1 items-center gap-6 sm:gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Banner Slider: Top on mobile, Right side on laptop & PC */}
          <div className="order-1 lg:order-2 lg:col-span-6">
            {isExternal ? (
              <a
                href={currentSlide.redirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={currentSlide.title || "Open banner offer"}
                className="block"
              >
                {bannerFrame}
              </a>
            ) : (
              <Link
                href={currentSlide.redirectUrl || "/shop"}
                aria-label={currentSlide.title || "Open banner offer"}
                className="block"
              >
                {bannerFrame}
              </Link>
            )}
          </div>

          {/* Left Content Stage (Below slider on mobile, Left side on laptop & PC) */}
          <div className="order-2 lg:order-1 lg:col-span-6">
            {/* Eyebrow Metadata Strip */}
            <motion.div
              initial={animateAny ? { opacity: 0, y: 10 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: animateAny ? 0.45 : 0 }}
              className="inline-flex items-center gap-2 rounded-full border border-[#d6d9e0] bg-white/92 px-3 py-1 backdrop-blur-xs sm:px-3.5 sm:py-1.5"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#0b0c0e]" />
              <span className="font-mono text-[10px] font-medium tracking-[0.16em] text-[#262930] uppercase sm:text-[11px]">
                New Launch // Made in India
              </span>
            </motion.div>

            {/* Fluid Headline */}
            <motion.h1
              initial={animateAny ? { opacity: 0, y: 14 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: animateAny ? 0.6 : 0,
                delay: animateAny ? 0.06 : 0,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="mt-3 font-display text-[clamp(1.95rem,4.8vw,4.15rem)] font-bold leading-[0.95] tracking-[-0.03em] text-[#0b0c0e] sm:mt-4"
            >
              CRAFTED IN
              <br />
              <span className="text-[#454a54]">QUALITY</span>
              <br />
              MATERIALS.
            </motion.h1>

            {/* Concise Brand Narrative */}
            <motion.p
              initial={animateAny ? { opacity: 0, y: 12 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: animateAny ? 0.6 : 0,
                delay: animateAny ? 0.12 : 0,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="mt-3 max-w-md text-[13px] leading-relaxed text-[#2d3138] sm:mt-4 sm:max-w-lg sm:text-base lg:text-[17px]"
            >
              Crafted in clean, versatile shades across every colour.{" "}
              <strong className="font-semibold text-[#0b0c0e]">EINAR™</strong>{" "}
              brings you t-shirts crafted from quality materials with a strong fit
              inspired by <span className="italic">The One Warrior</span>.
            </motion.p>

            {/* Primary & Secondary CTAs */}
            <motion.div
              initial={animateAny ? { opacity: 0, y: 12 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: animateAny ? 0.55 : 0,
                delay: animateAny ? 0.18 : 0,
              }}
              className="mt-4 flex flex-col gap-2 sm:mt-6 sm:flex-row sm:items-center sm:gap-3"
            >
              <button
                type="button"
                onClick={() => scrollToSection("collection")}
                className="group inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#0d0e11] px-6 py-2.5 text-xs font-semibold tracking-[0.15em] text-white uppercase shadow-[0_10px_24px_-10px_rgba(11,12,14,0.45)] transition-all hover:bg-[#252830] active:scale-[0.99] sm:min-h-[48px] sm:w-auto sm:px-7"
              >
                <span>Shop T-Shirts</span>
                <ArrowDownRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
              </button>

              <button
                type="button"
                onClick={() => scrollToSection("lookbook")}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[#c8cdd5] bg-white/90 px-6 py-2.5 text-xs font-semibold tracking-[0.14em] text-[#0b0c0e] uppercase backdrop-blur-xs transition-colors hover:border-[#0b0c0e] hover:bg-white sm:min-h-[48px] sm:w-auto"
              >
                <span>Size Guide</span>
              </button>
            </motion.div>

            {/* Compact Telemetry Row */}
            <motion.div
              initial={animateAny ? { opacity: 0, y: 12 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: animateAny ? 0.55 : 0,
                delay: animateAny ? 0.24 : 0,
              }}
              className="mt-4 grid grid-cols-3 gap-2 border-t border-[#d6d9e0]/90 pt-3.5 sm:mt-6 sm:gap-3 sm:pt-5"
            >
              <div className="rounded-xl border border-[#dfe2e7]/80 bg-white/90 px-2.5 py-2 backdrop-blur-xs sm:px-3.5 sm:py-3">
                <div className="flex items-center gap-1 text-[#5e6470]">
                  <Layers className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                  <span className="truncate font-mono text-[9px] uppercase sm:text-[10px]">
                    Fabric
                  </span>
                </div>
                <p className="mt-0.5 font-display text-xs font-bold text-[#0b0c0e] sm:mt-1 sm:text-base">
                  Quality Materials
                </p>
              </div>
              <div className="rounded-xl border border-[#dfe2e7]/80 bg-white/90 px-2.5 py-2 backdrop-blur-xs sm:px-3.5 sm:py-3">
                <div className="flex items-center gap-1 text-[#5e6470]">
                  <ShieldCheck className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                  <span className="truncate font-mono text-[9px] uppercase sm:text-[10px]">
                    Finish
                  </span>
                </div>
                <p className="mt-0.5 font-display text-xs font-bold text-[#0b0c0e] sm:mt-1 sm:text-base">
                  High Quality
                </p>
              </div>
              <div className="rounded-xl border border-[#dfe2e7]/80 bg-white/90 px-2.5 py-2 backdrop-blur-xs sm:px-3.5 sm:py-3">
                <div className="flex items-center gap-1 text-[#5e6470]">
                  <Truck className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                  <span className="truncate font-mono text-[9px] uppercase sm:text-[10px]">
                    Shipping
                  </span>
                </div>
                <p className="mt-0.5 font-display text-xs font-bold text-[#0b0c0e] sm:mt-1 sm:text-base">
                  All India
                </p>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
