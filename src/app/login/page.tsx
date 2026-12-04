"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Lock, Mail } from "lucide-react";
import { useStore } from "@/components/StoreProvider";
import { getSafeRedirectPath } from "@/lib/format";

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = getSafeRedirectPath(searchParams.get("redirect"));
  const { refreshAuthAndData } = useStore();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed.");
        return;
      }
      await refreshAuthAndData();
      if (data.user?.role === "admin" && redirectTo === "/") {
        router.push("/admin");
      } else {
        router.push(redirectTo);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-9rem)] max-w-md items-center px-4 py-12">
      <div className="w-full rounded-3xl border border-[#dfe2e7] bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-col items-center text-center">
          <Image
            src="/brand/einar-emblem-dark.png"
            alt="EINAR"
            width={54}
            height={38}
            className="h-9 w-auto"
          />
          <h1 className="mt-4 font-display text-2xl font-bold text-[#0b0c0e]">
            SIGN IN TO EINAR™
          </h1>
          <p className="mt-1.5 text-xs text-[#5e6470]">
            Access your saved bag, wishlist, addresses, and orders.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="font-mono text-[11px] font-semibold text-[#5e6470] uppercase"
            >
              Email Address
            </label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#888f9c]" />
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.in"
                className="min-h-[46px] w-full rounded-xl border border-[#d6d9e0] bg-[#f6f7f9] pr-4 pl-10 text-sm text-[#0b0c0e] focus:border-[#0b0c0e] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="font-mono text-[11px] font-semibold text-[#5e6470] uppercase"
            >
              Password
            </label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#888f9c]" />
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="min-h-[46px] w-full rounded-xl border border-[#d6d9e0] bg-[#f6f7f9] pr-4 pl-10 text-sm text-[#0b0c0e] focus:border-[#0b0c0e] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0d0e11] text-xs font-semibold tracking-[0.14em] text-white uppercase transition-colors hover:bg-[#262930] disabled:opacity-55"
          >
            <span>{loading ? "Signing In..." : "Sign In"}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[#5e6470]">
          New to EINAR?{" "}
          <Link
            href={`/register${
              redirectTo !== "/"
                ? `?redirect=${encodeURIComponent(redirectTo)}`
                : ""
            }`}
            className="font-semibold text-[#0b0c0e] underline"
          >
            Create an Account
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md px-4 py-16">
          <div className="h-96 animate-pulse rounded-3xl bg-[#eceef1]" />
        </div>
      }
    >
      <LoginFormInner />
    </Suspense>
  );
}
