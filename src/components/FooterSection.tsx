"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUp, Check, Send } from "lucide-react";
import { RevealBlock } from "./RevealBlock";
import { useMotionSettings } from "./MotionProvider";
import { useStore } from "./StoreProvider";

export function FooterSection() {
  const pathname = usePathname();
  const { scrollToSection } = useMotionSettings();
  const { user } = useStore();
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "saving" | "error" | "joined">(
    "idle"
  );
  const [errMsg, setErrMsg] = useState("");
  const [shopCategories, setShopCategories] = useState<
    { slug: string; name: string }[]
  >([]);

  const isAdminRoute = Boolean(pathname?.startsWith("/admin"));

  useEffect(() => {
    if (isAdminRoute) return;
    let active = true;
    fetch("/api/categories", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.categories)) {
          setShopCategories(data.categories);
        }
      })
      .catch(() => {
        // ignore transient category load errors
      });
    return () => {
      active = false;
    };
  }, [isAdminRoute, pathname]);

  if (isAdminRoute) {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setStatus("error");
      setErrMsg("Please enter a valid email address.");
      return;
    }

    setStatus("saving");
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleaned }),
      });
      if (!res.ok) {
        const d = await res.json();
        setStatus("error");
        setErrMsg(d.error || "Could not save your email.");
        return;
      }
      setStatus("joined");
      setEmail("");
    } catch {
      setStatus("error");
      setErrMsg("Could not connect. Please try again.");
    }
  };

  const isHomePage = pathname === "/";

  return (
    <footer className="bg-[#f6f7f9]">
      {/* Pre-Footer Light Grey Early Updates (Home Page Only) */}
      {isHomePage && (
      <section className="border-b border-[#dfe2e7] py-14 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <RevealBlock>
            <span className="font-mono text-[11px] font-medium tracking-[0.2em] text-[#5e6470] uppercase">
              Early Updates
            </span>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0b0c0e] sm:text-4xl">
              GET UPDATES ON NEW DROPS
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[#454a54] sm:text-base">
              We stitch our t-shirts in small batches. Enter your email to know
              first when our next batch arrives in India.
            </p>

            {status === "joined" ? (
              <div className="mx-auto mt-7 inline-flex items-center gap-2.5 rounded-full border border-[#0b0c0e] bg-white px-5 py-3 text-sm font-medium text-[#0b0c0e]">
                <Check className="h-4 w-4" />
                <span>Thanks! You are on the EINAR update list.</span>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                noValidate
                className="mx-auto mt-7 flex max-w-md flex-col gap-2.5 sm:flex-row"
              >
                <label htmlFor="einar-dispatch-email" className="sr-only">
                  Email address
                </label>
                <input
                  id="einar-dispatch-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (status === "error") setStatus("idle");
                  }}
                  placeholder="you@example.in"
                  className="min-h-[48px] flex-1 rounded-full border border-[#cfd3db] bg-white px-5 text-sm text-[#0b0c0e] placeholder:text-[#888f9c] focus:border-[#0b0c0e] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={status === "saving"}
                  className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-full bg-[#0d0e11] px-6 text-xs font-semibold tracking-[0.14em] text-white uppercase transition-colors hover:bg-[#262930] disabled:opacity-60"
                >
                  <span>{status === "saving" ? "Saving..." : "Notify Me"}</span>
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>
            )}

            {status === "error" && (
              <p className="mt-2.5 font-mono text-xs text-[#262930]">
                {errMsg}
              </p>
            )}
          </RevealBlock>
        </div>
      </section>
      )}

      {/* Dark Contrast Architectural Footer */}
      <div className="bg-[#0a0b0d] bg-studio-grid-dark text-[#eceef1]">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-10 border-b border-white/10 pb-10 md:grid-cols-12">
            <div className="flex flex-col items-center text-center md:col-span-4 md:items-start md:text-left">
              <Image
                src="/brand/einar-lockup-light.png"
                alt="EINAR — The One Warrior"
                width={260}
                height={147}
                className="h-24 w-auto object-contain sm:h-28"
              />
              <p className="mt-4 max-w-xs text-xs leading-relaxed text-[#9ea3ab]">
                Crafted from quality materials across versatile colours — made
                for daily comfort and strength.
              </p>
              <a
                href="https://www.instagram.com/einarindia?avpt=d3NzaGYzNmo3cHc1&utm_source=qr"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Follow EINAR on Instagram"
                className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2 font-mono text-[11px] font-medium tracking-wider text-white transition-colors hover:border-white/35 hover:bg-white/10"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="h-4 w-4 shrink-0"
                >
                  <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                </svg>
                <span>Instagram</span>
              </a>
            </div>

            <div className="grid grid-cols-2 gap-6 text-sm sm:grid-cols-3 md:col-span-8">
              <div>
                <p className="font-mono text-[10px] tracking-[0.18em] text-[#888f9c] uppercase">
                  Shop
                </p>
                <ul className="mt-3 space-y-2.5 text-xs text-[#d1d5db]">
                  <li>
                    <Link href="/shop" className="hover:text-white">
                      All T-Shirts
                    </Link>
                  </li>
                  {shopCategories.map((cat) => (
                    <li key={cat.slug}>
                      <Link
                        href={`/shop?category=${encodeURIComponent(cat.slug)}`}
                        className="hover:text-white"
                      >
                        {cat.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <p className="font-mono text-[10px] tracking-[0.18em] text-[#888f9c] uppercase">
                  Account
                </p>
                <ul className="mt-3 space-y-2.5 text-xs text-[#d1d5db]">
                  <li>
                    <Link href="/cart" className="hover:text-white">
                      Shopping Bag
                    </Link>
                  </li>
                  <li>
                    <Link href="/wishlist" className="hover:text-white">
                      Wishlist
                    </Link>
                  </li>
                  <li>
                    <Link href="/orders" className="hover:text-white">
                      Order History
                    </Link>
                  </li>
                  <li>
                    <Link
                      href={user ? "/profile" : "/login"}
                      className="hover:text-white"
                    >
                      {user ? "My Profile" : "Sign In / Register"}
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <p className="font-mono text-[10px] tracking-[0.18em] text-[#888f9c] uppercase">
                  Brand Story
                </p>
                <ul className="mt-3 space-y-2.5 text-xs text-[#d1d5db]">
                  <li>
                    <Link href="/#lookbook" className="hover:text-white">
                      Size Guide
                    </Link>
                  </li>
                  <li>
                    <Link href="/contact" className="hover:text-white">
                      Contact Us
                    </Link>
                  </li>
                  <li>
                    <a href="tel:+918838016690" className="hover:text-white">
                      +91 88380 16690
                    </a>
                  </li>
                  <li>
                    <a
                      href="mailto:studioeinar@gmail.com"
                      className="hover:text-white"
                    >
                      studioeinar@gmail.com
                    </a>
                  </li>
                  {user?.role === "admin" && (
                    <li>
                      <Link href="/admin" className="text-white underline">
                        Admin Console
                      </Link>
                    </li>
                  )}
                  <li>
                    <button
                      type="button"
                      onClick={() => scrollToSection("top")}
                      className="inline-flex items-center gap-1.5 text-xs text-[#9ea3ab] transition-colors hover:text-white"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                      <span>Back to Top</span>
                    </button>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-col items-center justify-between gap-3 text-center font-mono text-[11px] text-[#888f9c] md:flex-row md:text-left">
            <p>© 2026 EINAR™ INDIA. ALL RIGHTS RESERVED.</p>
            <p className="font-sans text-[11px] tracking-wide text-[#9ea3ab]">
              Developed by{" "}
              <a
                href="https://ztoitech.com"
                target="_blank"
                rel="noopener noreferrer"
                className="font-michroma tracking-wider text-[#ff4d00] transition-opacity hover:opacity-80 hover:underline"
              >
                ZTOI TECH
              </a>
            </p>
            <p>THE ONE WARRIOR • QUALITY T-SHIRTS</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
