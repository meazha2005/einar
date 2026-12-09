import React, { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { MotionProvider } from "@/components/MotionProvider";
import { StoreProvider } from "@/components/StoreProvider";
import { Navbar } from "@/components/Navbar";
import { FooterSection } from "@/components/FooterSection";
import { CartDrawer } from "@/components/CartDrawer";

const plusJakarta = localFont({
  src: "../fonts/plus-jakarta-sans-latin-wght-normal.woff2",
  variable: "--font-plus-jakarta",
  weight: "200 800",
  display: "swap",
});

const spaceGrotesk = localFont({
  src: "../fonts/space-grotesk-latin-wght-normal.woff2",
  variable: "--font-space-grotesk",
  weight: "300 700",
  display: "swap",
});

const jetbrainsMono = localFont({
  src: "../fonts/jetbrains-mono-latin-wght-normal.woff2",
  variable: "--font-jetbrains-mono",
  weight: "100 800",
  display: "swap",
});

const michroma = localFont({
  src: "../fonts/michroma-latin-400-normal.woff2",
  variable: "--font-michroma",
  weight: "400",
  display: "swap",
});

export const metadata: Metadata = {
  title: "EINAR™ — The One Warrior | Quality T-Shirts India",
  description:
    "Clean everyday t-shirts crafted from quality materials across all essential colours in India. Everyday comfort and strong fit by EINAR.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f6f7f9",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable} ${michroma.variable}`}
      suppressHydrationWarning
    >
      <body className="flex min-h-dvh flex-col bg-[#f6f7f9] text-[#0b0c0e] antialiased selection:bg-[#0d0e11] selection:text-white">
        <MotionProvider>
          <StoreProvider>
            <Suspense fallback={<div className="h-16 sm:h-[72px]" />}>
              <Navbar />
            </Suspense>
            <div className="flex-1">{children}</div>
            <Suspense fallback={null}>
              <FooterSection />
            </Suspense>
            <CartDrawer />
          </StoreProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
