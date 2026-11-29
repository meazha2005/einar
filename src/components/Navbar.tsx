"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Menu,
  X,
  ShoppingBag,
  ArrowUpRight,
  Heart,
  User,
  Shield,
  Package,
} from "lucide-react";
import { useMotionSettings } from "./MotionProvider";
import { useStore } from "./StoreProvider";

const PRIMARY_NAV = [
  { href: "/", label: "Home" },
  { href: "/shop", label: "T-Shirts" },
  { href: "/wishlist", label: "Wishlist" },
  { href: "/orders", label: "Orders" },
  { href: "/contact", label: "Contact" },
];

export function Navbar() {
  const pathname = usePathname();
  const { setScrollLocked } = useMotionSettings();
  const { user, cartCount, setCartOpen, wishlistIds } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setScrollLocked(mobileOpen);
  }, [mobileOpen, setScrollLocked]);

  // Hide storefront navbar inside dedicated admin shell
  if (pathname?.startsWith("/admin")) {
    return null;
  }

  return (
    <>
      <header
        className={`sticky top-0 z-40 transition-colors duration-300 ${
          scrolled
            ? "border-b border-[#dfe2e7] bg-white/92 backdrop-blur-md"
            : "border-b border-transparent bg-[#f6f7f9]/88 backdrop-blur-sm"
        }`}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:h-[72px] sm:px-6 lg:px-8">
          {/* Brand Logo */}
          <Link
            href="/"
            aria-label="EINAR home"
            className="group flex min-h-[48px] items-center gap-3 text-left focus:outline-none sm:gap-3.5"
          >
            <span className="relative flex h-11 w-14 shrink-0 items-center justify-center transition-transform duration-300 group-hover:scale-105 sm:h-12 sm:w-16">
              <Image
                src="/brand/einar-emblem-dark.png"
                alt="EINAR Spartan emblem"
                width={64}
                height={46}
                className="h-full w-full object-contain"
                priority
              />
            </span>
            <span className="flex flex-col items-center text-center leading-none">
              <span className="relative inline-block pl-[0.24em] font-display text-lg font-bold leading-none tracking-[0.24em] text-[#0b0c0e] sm:text-xl">
                EINAR
                <span
                  aria-label="Trademark"
                  className="absolute top-0 left-[calc(100%-3px)] font-sans text-[10px] font-bold leading-none tracking-normal text-[#0b0c0e]"
                >
                  ™
                </span>
              </span>
              <span className="mt-1 pl-[0.18em] font-mono text-[8.5px] tracking-[0.18em] text-[#5e6470] uppercase sm:text-[9px]">
                The One Warrior
              </span>
            </span>
          </Link>

          {/* Desktop & Tablet Navigation */}
          <nav
            aria-label="Primary pages"
            className="hidden items-center gap-1 md:flex"
          >
            {PRIMARY_NAV.map((link) => {
              const isActive =
                link.href === "/"
                  ? pathname === "/"
                  : pathname?.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`relative isolate rounded-full px-3.5 py-2 text-xs font-medium tracking-[0.12em] uppercase transition-colors ${
                    isActive
                      ? "text-[#0b0c0e]"
                      : "text-[#5e6470] hover:text-[#0b0c0e]"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={{
                        type: "spring",
                        stiffness: 380,
                        damping: 32,
                      }}
                      className="absolute inset-0 z-0 rounded-full bg-[#e6e8ec]"
                    />
                  )}
                  <span className="relative z-10">{link.label}</span>
                </Link>
              );
            })}

            {user?.role === "admin" && (
              <Link
                href="/admin"
                className="ml-1 inline-flex items-center gap-1.5 rounded-full border border-[#0b0c0e] bg-[#0b0c0e]/5 px-3 py-1.5 text-[11px] font-semibold tracking-wider text-[#0b0c0e] uppercase hover:bg-[#0b0c0e] hover:text-white"
              >
                <Shield className="h-3 w-3" />
                <span>Admin</span>
              </Link>
            )}
          </nav>

          {/* Right Controls: Wishlist, Account, Bag, Mobile Menu */}
          <div className="flex items-center gap-2">
            <Link
              href="/wishlist"
              aria-label={`Wishlist (${wishlistIds.length} saved)`}
              className="relative hidden h-[40px] w-[40px] items-center justify-center rounded-full border border-[#d6d9e0] bg-white text-[#0b0c0e] transition-colors hover:border-[#0b0c0e] sm:inline-flex"
            >
              <Heart className="h-4 w-4" />
              {wishlistIds.length > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#0d0e11] px-1 font-mono text-[9px] font-bold text-white">
                  {wishlistIds.length}
                </span>
              )}
            </Link>

            <Link
              href={user ? "/profile" : "/login"}
              aria-label={user ? "My Profile" : "Sign in"}
              className="hidden min-h-[40px] items-center gap-1.5 rounded-full border border-[#d6d9e0] bg-white px-3.5 py-2 text-xs font-medium text-[#0b0c0e] transition-colors hover:border-[#0b0c0e] sm:inline-flex"
            >
              <User className="h-3.5 w-3.5" />
              <span className="max-w-[90px] truncate">
                {user ? user.name.split(" ")[0] : "Sign In"}
              </span>
            </Link>

            {/* Bag Drawer Button */}
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Open shopping bag (${cartCount} items)`}
              className="relative flex min-h-[40px] items-center gap-2 rounded-full bg-[#0d0e11] px-3.5 py-2 text-xs font-medium tracking-wider text-white uppercase transition-all hover:bg-[#262930] active:scale-[0.98]"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="hidden sm:inline">Bag</span>
              <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-white/15 px-1.5 font-mono text-[11px] text-white">
                {cartCount}
              </span>
            </button>

            {/* Mobile Hamburger Button */}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
              className="flex h-[40px] w-[40px] items-center justify-center rounded-full border border-[#d6d9e0] bg-white text-[#0b0c0e] transition-colors hover:bg-[#eceef1] md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 md:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              onClick={() => setMobileOpen(false)}
              className="absolute inset-0 bg-[#0b0c0e]/45 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 320 }}
              aria-label="Mobile Navigation"
              className="absolute inset-0 flex h-full w-full flex-col justify-between overflow-y-auto bg-[#f6f7f9] p-6"
            >
              <div>
                <div className="flex items-center justify-between border-b border-[#dfe2e7] pb-4">
                  <div className="flex items-center gap-2.5">
                    <Image
                      src="/brand/einar-emblem-dark.png"
                      alt="EINAR"
                      width={40}
                      height={29}
                      className="h-7 w-auto object-contain"
                    />
                    <span className="font-display text-sm font-bold tracking-[0.24em] text-[#0b0c0e]">
                      EINAR™
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    aria-label="Close navigation menu"
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-[#d6d9e0] bg-white text-[#0b0c0e]"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <nav className="mt-5 flex flex-col gap-2">
                  {[
                    { href: "/", label: "Home", num: "01" },
                    { href: "/shop", label: "All T-Shirts", num: "02" },
                    { href: "/cart", label: `Shopping Bag (${cartCount})`, num: "03" },
                    { href: "/wishlist", label: `Wishlist (${wishlistIds.length})`, num: "04" },
                    { href: "/orders", label: "Order History", num: "05" },
                    { href: "/contact", label: "Contact Us", num: "06" },
                    {
                      href: user ? "/profile" : "/login",
                      label: user ? "My Profile" : "Sign In / Sign Up",
                      num: "07",
                    },
                  ].map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setMobileOpen(false)}
                      className="flex min-h-[48px] items-center justify-between rounded-xl border border-transparent bg-white px-4 transition-colors hover:border-[#d6d9e0]"
                    >
                      <span className="flex items-center gap-3">
                        <span className="font-mono text-xs text-[#888f9c]">
                          {link.num}
                        </span>
                        <span className="font-display text-base font-semibold tracking-tight text-[#0b0c0e]">
                          {link.label}
                        </span>
                      </span>
                      <ArrowUpRight className="h-4 w-4 text-[#5e6470]" />
                    </Link>
                  ))}

                  {user?.role === "admin" && (
                    <Link
                      href="/admin"
                      onClick={() => setMobileOpen(false)}
                      className="flex min-h-[48px] items-center justify-between rounded-xl bg-[#0d0e11] px-4 text-white"
                    >
                      <span className="flex items-center gap-3">
                        <Shield className="h-4 w-4" />
                        <span className="font-display text-base font-semibold">
                          Admin Dashboard
                        </span>
                      </span>
                      <Package className="h-4 w-4" />
                    </Link>
                  )}
                </nav>
              </div>

              <div className="mt-6">
                <div className="rounded-2xl bg-[#0d0e11] p-5 text-white">
                  <Image
                    src="/brand/einar-lockup-light.png"
                    alt="EINAR - The One Warrior"
                    width={200}
                    height={112}
                    className="mx-auto h-18 w-auto object-contain"
                  />
                  <Link
                    href="/shop"
                    onClick={() => setMobileOpen(false)}
                    className="mt-4 flex min-h-[44px] w-full items-center justify-center rounded-xl bg-white text-xs font-semibold tracking-[0.14em] text-[#0b0c0e] uppercase transition-colors hover:bg-[#e5e7eb]"
                  >
                    Shop All T-Shirts
                  </Link>
                </div>

                <p className="mt-4 text-center text-[11px] text-[#5e6470]">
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
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
