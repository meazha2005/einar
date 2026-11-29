"use client";

import React, { useState } from "react";
import { CheckCircle2, Eye, EyeOff, KeyRound } from "lucide-react";
import { useStore } from "@/components/StoreProvider";

export default function AdminChangePasswordPage() {
  const { user } = useStore();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setSuccessMsg("");

    if (newPassword.length < 6) {
      setErr("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErr("New password and confirmation do not match.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data?.error || "Could not update password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccessMsg(
        data?.message || "Admin login password updated successfully."
      );
    } catch {
      setErr("Network error while changing password.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <span className="font-mono text-[11px] font-medium tracking-[0.2em] text-[#5e6470] uppercase">
          Account Security
        </span>
        <h1 className="mt-1 font-display text-2xl font-bold text-[#0b0c0e] sm:text-3xl">
          CHANGE ADMIN PASSWORD
        </h1>
        <p className="mt-1 text-xs text-[#5e6470]">
          Signed in as <strong className="text-[#0b0c0e]">{user?.email}</strong>
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-3xl border border-[#dfe2e7] bg-white p-6 shadow-xs sm:p-8"
      >
        <div className="flex items-center gap-2.5 border-b border-[#eceef1] pb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0d0e11] text-white">
            <KeyRound className="h-4 w-4" />
          </div>
          <div>
            <p className="font-display text-base font-bold text-[#0b0c0e]">
              Update Admin Credentials
            </p>
            <p className="text-xs text-[#5e6470]">
              Use a strong password with at least 6 characters.
            </p>
          </div>
        </div>

        <div>
          <label
            htmlFor="admin-curr-pass"
            className="font-mono text-[10px] font-semibold tracking-wider text-[#5e6470] uppercase"
          >
            Current Password
          </label>
          <div className="relative mt-1.5">
            <input
              id="admin-curr-pass"
              type={showCurrent ? "text" : "password"}
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="min-h-[46px] w-full rounded-xl border border-[#d6d9e0] bg-[#f9fafb] pr-11 pl-3.5 text-sm focus:border-[#0b0c0e] focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowCurrent((v) => !v)}
              aria-label={showCurrent ? "Hide current password" : "Show current password"}
              className="absolute top-1/2 right-3 -translate-y-1/2 text-[#5e6470] hover:text-[#0b0c0e]"
            >
              {showCurrent ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="admin-new-pass"
            className="font-mono text-[10px] font-semibold tracking-wider text-[#5e6470] uppercase"
          >
            New Password
          </label>
          <div className="relative mt-1.5">
            <input
              id="admin-new-pass"
              type={showNew ? "text" : "password"}
              required
              minLength={6}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="min-h-[46px] w-full rounded-xl border border-[#d6d9e0] bg-[#f9fafb] pr-11 pl-3.5 text-sm focus:border-[#0b0c0e] focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowNew((v) => !v)}
              aria-label={showNew ? "Hide new password" : "Show new password"}
              className="absolute top-1/2 right-3 -translate-y-1/2 text-[#5e6470] hover:text-[#0b0c0e]"
            >
              {showNew ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="admin-confirm-pass"
            className="font-mono text-[10px] font-semibold tracking-wider text-[#5e6470] uppercase"
          >
            Confirm New Password
          </label>
          <input
            id="admin-confirm-pass"
            type={showNew ? "text" : "password"}
            required
            minLength={6}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#d6d9e0] bg-[#f9fafb] px-3.5 text-sm focus:border-[#0b0c0e] focus:bg-white focus:outline-none"
          />
        </div>

        {err && (
          <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {err}
          </p>
        )}

        {successMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
            <span>{successMsg}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="min-h-[46px] w-full rounded-xl bg-[#0d0e11] text-xs font-semibold tracking-wider text-white uppercase hover:bg-[#262930] disabled:opacity-50"
        >
          {saving ? "Updating Password..." : "Update Admin Password"}
        </button>
      </form>
    </div>
  );
}
