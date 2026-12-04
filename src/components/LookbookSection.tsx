"use client";

import React from "react";
import Image from "next/image";
import { ArrowUpRight, Ruler } from "lucide-react";
import { FIT_COMPARISON } from "@/data/einarData";
import { RevealBlock } from "./RevealBlock";
import { useMotionSettings } from "./MotionProvider";

export function LookbookSection() {
  const { scrollToSection } = useMotionSettings();

  return (
    <section
      id="lookbook"
      className="border-b border-[#dfe2e7] bg-white py-14 sm:py-20 lg:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <RevealBlock className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <span className="font-mono text-[11px] font-medium tracking-[0.2em] text-[#5e6470] uppercase">
              Style & Size Guide
            </span>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0b0c0e] sm:text-4xl lg:text-5xl">
              HOW IT FITS YOU
            </h2>
          </div>

          <button
            type="button"
            onClick={() => scrollToSection("collection")}
            className="inline-flex min-h-[42px] w-fit items-center gap-2 rounded-full border border-[#cfd3db] bg-[#f6f7f9] px-5 py-2 text-xs font-semibold tracking-[0.12em] text-[#0b0c0e] uppercase transition-colors hover:border-[#0b0c0e] hover:bg-[#eceef1]"
          >
            <span>See All T-Shirts</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </RevealBlock>

        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
          {/* T-Shirt Measurement Guide Visual */}
          <RevealBlock className="lg:col-span-6">
            <div className="flex h-full flex-col justify-between overflow-hidden rounded-3xl border border-[#dfe2e7] bg-[#e2e5e9]">
              <div className="relative my-auto aspect-[4/3] w-full">
                <Image
                  src="/images/size-chart-guide.jpg"
                  alt="EINAR t-shirt measurement diagram showing garment chest width, body length, and sleeve length"
                  fill
                  sizes="(max-width: 1023px) 100vw, 50vw"
                  className="object-contain object-center"
                />
              </div>

              <div className="m-3 flex flex-col justify-between gap-3 rounded-2xl border border-white/15 bg-[#0d0e11] p-4 text-white sm:m-4 sm:flex-row sm:items-center sm:p-5">
                <div>
                  <span className="font-mono text-[10px] tracking-[0.18em] text-[#b4b8c2] uppercase">
                    How to Measure // Inches
                  </span>
                  <p className="mt-1 font-display text-base font-bold sm:text-lg">
                    Garment Chest • Length • Sleeves
                  </p>
                </div>
                <span className="w-fit shrink-0 rounded-full border border-white/25 px-3 py-1 font-mono text-[11px] text-[#e5e7eb]">
                  FLAT-LAY GUIDE
                </span>
              </div>
            </div>
          </RevealBlock>

          {/* Fit Architecture & Size Chart (Inches) Card */}
          <RevealBlock delay={0.08} className="lg:col-span-6">
            <div className="flex h-full flex-col justify-between rounded-3xl border border-[#dfe2e7] bg-[#f6f7f9] p-5 sm:p-7">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[#0b0c0e]">
                    <Ruler className="h-4 w-4" />
                    <span className="font-mono text-xs font-semibold tracking-wider uppercase">
                      Size Chart (Inches)
                    </span>
                  </div>

                  <span className="rounded-full border border-[#d6d9e0] bg-white px-3 py-1 font-mono text-[10px] font-semibold tracking-wider text-[#262930] uppercase">
                    Measured in Inches
                  </span>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-[#454a54]">
                  Match your chest measurement to find your clean EINAR fit. All
                  garment measurements below are in inches.
                </p>

                {/* Responsive Measurement Table */}
                <div className="mt-5 overflow-x-auto rounded-2xl border border-[#dfe2e7] bg-white">
                  <table className="w-full min-w-[420px] border-collapse text-left">
                    <thead>
                      <tr className="border-b border-[#eceef1] bg-[#f2f3f5] font-mono text-[10px] font-semibold tracking-wider text-[#5e6470] uppercase">
                        <th className="px-3.5 py-3">Size</th>
                        <th className="px-3 py-3 text-center">
                          To Fit your Chest Size
                        </th>
                        <th className="px-3 py-3 text-center">Garment Chest</th>
                        <th className="px-3 py-3 text-center">Length</th>
                        <th className="px-3.5 py-3 text-right">Sleeves</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eceef1]">
                      {FIT_COMPARISON.map((row) => (
                        <tr key={row.size} className="text-sm">
                          <td className="px-3.5 py-3 font-mono font-bold text-[#0b0c0e]">
                            {row.size}
                          </td>
                          <td className="px-3 py-3 text-center font-mono text-xs text-[#262930]">
                            {row.toFitChestIn}
                          </td>
                          <td className="px-3 py-3 text-center font-mono text-xs text-[#262930]">
                            {row.garmentChestIn}
                          </td>
                          <td className="px-3 py-3 text-center font-mono text-xs text-[#262930]">
                            {row.lengthIn}
                          </td>
                          <td className="px-3.5 py-3 text-right font-mono text-xs text-[#262930]">
                            {row.sleevesIn}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <p className="mt-4 font-mono text-[11px] text-[#5e6470]">
                Cold wash inside out • Dry in shade • Do not iron print
              </p>
            </div>
          </RevealBlock>
        </div>
      </div>
    </section>
  );
}
