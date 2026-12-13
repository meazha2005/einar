"use client";

import React, { Suspense, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Boxes,
  ExternalLink,
  Image as ImageIcon,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  MessageSquare,
  Package,
  Receipt,
  ShoppingBag,
  Users,
  X,
} from "lucide-react";
import { useStore } from "@/components/StoreProvider";

const ADMIN_LINKS = [
  { href: "/admin", label: "Sales Insights", icon: LayoutDashboard },
  { href: "/admin/direct-billing", label: "Direct Billing", icon: Receipt },
  { href: "/admin/orders", label: "Orders", icon: Package },
  { href: "/admin/products", label: "Products", icon: ShoppingBag },
  { href: "/admin/inventory", label: "Inventory", icon: Boxes },
  { href: "/admin/customers", label: "Customers", icon: Users },
  { href: "/admin/contact", label: "Contact Enquiries", icon: MessageSquare },
  { href: "/admin/newsletter", label: "Newsletter List", icon: Mail },
  { href: "/admin/hero-banners", label: "Hero Banners", icon: Megaphone },
  { href: "/admin/media", label: "Media & Files", icon: ImageIcon },
  { href: "/admin/analytics", label: "Web & Customer Analytics", icon: BarChart3 },
  { href: "/admin/password", label: "Change Password", icon: KeyRound },
];

function AdminSpinnerOverlay() {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#f6f7f9] p-6">
      <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#0d0e11] border-t-transparent" />
    </div>
  );
}

function AdminAuthOverlay() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, authLoading } = useStore();

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace(`/login?redirect=${encodeURIComponent(pathname || "/admin")}`);
    } else if (user.role !== "admin") {
      router.replace("/");
    }
  }, [authLoading, user, pathname, router]);

  if (authLoading || !user || user.role !== "admin") {
    return <AdminSpinnerOverlay />;
  }

  return null;
}

function AdminDesktopSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { logout } = useStore();

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  return (
    <aside className="hidden border-r border-[#dfe2e7] bg-white p-5 lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col lg:justify-between lg:overflow-y-auto">
      <div>
        <Link href="/admin" className="flex items-center gap-3 pb-6">
          <Image
            src="/brand/einar-emblem-dark.png"
            alt="EINAR"
            width={44}
            height={32}
            className="h-8 w-auto"
          />
          <div>
            <p className="font-display text-sm font-bold tracking-[0.2em]">
              EINAR™
            </p>
            <p className="font-mono text-[10px] text-[#5e6470] uppercase">
              Admin Console
            </p>
          </div>
        </Link>

        <nav className="space-y-1">
          {ADMIN_LINKS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname?.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex min-h-[42px] items-center gap-3 rounded-xl px-3.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-[#0d0e11] text-white"
                    : "text-[#454a54] hover:bg-[#f2f3f5] hover:text-[#0b0c0e]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2 border-t border-[#eceef1] pt-4">
        <Link
          href="/"
          className="flex min-h-[40px] items-center justify-between rounded-xl border border-[#dfe2e7] px-3.5 text-xs font-medium text-[#0b0c0e] hover:bg-[#f6f7f9]"
        >
          <span>View Storefront</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="flex min-h-[40px] w-full items-center gap-2 rounded-xl px-3.5 text-xs font-medium text-[#5e6470] hover:bg-red-50 hover:text-red-700"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
}

function AdminMobileHeaderAndDrawer() {
  const pathname = usePathname();
  const router = useRouter();
  const { logout } = useStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  return (
    <>
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#dfe2e7] bg-white px-4 lg:hidden">
        <Link href="/admin" className="flex items-center gap-2.5">
          <Image
            src="/brand/einar-emblem-dark.png"
            alt="EINAR"
            width={36}
            height={26}
            className="h-7 w-auto"
          />
          <span className="font-display text-sm font-bold tracking-[0.18em]">
            EINAR ADMIN
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          aria-label="Open admin menu"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#dfe2e7]"
        >
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            onClick={() => setSidebarOpen(false)}
            className="absolute inset-0 bg-[#0b0c0e]/45"
          />
          <aside className="relative z-10 flex h-full w-72 flex-col justify-between overflow-y-auto bg-white p-5">
            <div>
              <div className="flex items-center justify-between border-b border-[#eceef1] pb-4">
                <span className="font-display text-sm font-bold tracking-widest">
                  EINAR ADMIN
                </span>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  aria-label="Close admin menu"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-[#dfe2e7]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <nav className="mt-4 space-y-1">
                {ADMIN_LINKS.map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.href === "/admin"
                      ? pathname === "/admin"
                      : pathname?.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setSidebarOpen(false)}
                      className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 text-xs font-semibold ${
                        active
                          ? "bg-[#0d0e11] text-white"
                          : "text-[#454a54] hover:bg-[#f2f3f5]"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
            <div className="space-y-2 border-t border-[#eceef1] pt-4">
              <Link
                href="/"
                onClick={() => setSidebarOpen(false)}
                className="flex min-h-[42px] items-center justify-between rounded-xl border border-[#dfe2e7] px-3.5 text-xs font-medium"
              >
                <span>Back to Website</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="flex min-h-[42px] w-full items-center gap-2 rounded-xl px-3.5 text-xs font-medium text-red-600"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh bg-[#f6f7f9] text-[#0b0c0e]">
      <Suspense fallback={<AdminSpinnerOverlay />}>
        <AdminAuthOverlay />
      </Suspense>

      <Suspense
        fallback={
          <aside className="hidden border-r border-[#dfe2e7] bg-white p-5 lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64" />
        }
      >
        <AdminDesktopSidebar />
      </Suspense>

      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <Suspense
          fallback={
            <header className="sticky top-0 z-30 h-16 border-b border-[#dfe2e7] bg-white lg:hidden" />
          }
        >
          <AdminMobileHeaderAndDrawer />
        </Suspense>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
