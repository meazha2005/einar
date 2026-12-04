"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Lock, Mail, Phone, User } from "lucide-react";
import { useStore } from "@/components/StoreProvider";
import { getSafeRedirectPath } from "@/lib/format";

function RegisterFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = getSafeRedirectPath(searchParams.get("redirect"));
  const { refreshAuthAndData } = useStore();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create account.");
        return;
      }
      await refreshAuthAndData();
      router.push(redirectTo);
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
            CREATE ACCOUNT
          </h1>
          <p className="mt-1.5 text-xs text-[#5e6470]">
            Save delivery addresses, track orders, and receive email invoices.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="reg-name"
              className="font-mono text-[11px] font-semibold text-[#5e6470] uppercase"
            >
              Full Name
            </label>
            <div className="relative mt-1.5">
              <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#888f9c]" />
              <input
                id="reg-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Arjun Kumar"
                className="min-h-[46px] w-full rounded-xl border border-[#d6d9e0] bg-[#f6f7f9] pr-4 pl-10 text-sm text-[#0b0c0e] focus:border-[#0b0c0e] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="reg-email"
              className="font-mono text-[11px] font-semibold text-[#5e6470] uppercase"
            >
              Email Address
            </label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#888f9c]" />
              <input
                id="reg-email"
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
              htmlFor="reg-phone"
              className="font-mono text-[11px] font-semibold text-[#5e6470] uppercase"
            >
              Mobile Number
            </label>
            <div className="relative mt-1.5">
              <Phone className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#888f9c]" />
              <input
                id="reg-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="min-h-[46px] w-full rounded-xl border border-[#d6d9e0] bg-[#f6f7f9] pr-4 pl-10 text-sm text-[#0b0c0e] focus:border-[#0b0c0e] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="reg-pass"
              className="font-mono text-[11px] font-semibold text-[#5e6470] uppercase"
            >
              Password (min 6 chars)
            </label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#888f9c]" />
              <input
                id="reg-pass"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a strong password"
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
            <span>{loading ? "Creating Account..." : "Create Account"}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[#5e6470]">
          Already have an account?{" "}
          <Link
            href={`/login${
              redirectTo !== "/"
                ? `?redirect=${encodeURIComponent(redirectTo)}`
                : ""
            }`}
            className="font-semibold text-[#0b0c0e] underline"
          >
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md px-4 py-16">
          <div className="h-96 animate-pulse rounded-3xl bg-[#eceef1]" />
        </div>
      }
    >
      <RegisterFormInner />
    </Suspense>
  );
}
