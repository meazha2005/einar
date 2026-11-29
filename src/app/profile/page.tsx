"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  LogOut,
  MapPin,
  Package,
  Plus,
  Shield,
  Trash2,
  User as UserIcon,
} from "lucide-react";
import { useStore, type ClientUser } from "@/components/StoreProvider";
import { INDIAN_STATES } from "@/lib/format";

interface AddressItem {
  id: number;
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

export default function ProfilePage() {
  const router = useRouter();
  const { user, authLoading, refreshAuthAndData, logout } = useStore();

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login?redirect=/profile");
    }
  }, [authLoading, user, router]);

  if (authLoading || !user) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <div className="h-64 animate-pulse rounded-3xl bg-[#eceef1]" />
      </div>
    );
  }

  return (
    <ProfileContent
      key={user.id}
      user={user}
      onRefresh={refreshAuthAndData}
      onLogout={async () => {
        await logout();
        router.push("/");
      }}
    />
  );
}

function ProfileContent({
  user,
  onRefresh,
  onLogout,
}: {
  user: ClientUser;
  onRefresh: () => Promise<void>;
  onLogout: () => Promise<void>;
}) {
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone || "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [profileMsg, setProfileMsg] = useState("");
  const [profileErr, setProfileErr] = useState("");

  const [addresses, setAddresses] = useState<AddressItem[]>([]);
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [addrForm, setAddrForm] = useState({
    label: "Home",
    recipientName: user.name,
    phone: user.phone || "",
    line1: "",
    line2: "",
    city: "",
    state: "Tamil Nadu",
    pincode: "",
    isDefault: true,
  });
  const [addrErr, setAddrErr] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/addresses", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.addresses) setAddresses(data.addresses);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg("");
    setProfileErr("");
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        phone,
        currentPassword: currentPassword || undefined,
        newPassword: newPassword || undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setProfileErr(data.error || "Could not update profile.");
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setProfileMsg("Profile details updated.");
    await onRefresh();
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddrErr("");
    const res = await fetch("/api/addresses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(addrForm),
    });
    const data = await res.json();
    if (!res.ok) {
      setAddrErr(data.error || "Could not save address.");
      return;
    }
    setAddresses(data.addresses || []);
    setShowAddrForm(false);
    setAddrForm({
      label: "Home",
      recipientName: user.name,
      phone: user.phone || "",
      line1: "",
      line2: "",
      city: "",
      state: "Tamil Nadu",
      pincode: "",
      isDefault: false,
    });
  };

  const handleSetDefault = async (addr: AddressItem) => {
    const res = await fetch("/api/addresses", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...addr, isDefault: true }),
    });
    if (res.ok) {
      const data = await res.json();
      setAddresses(data.addresses || []);
    }
  };

  const handleDeleteAddress = async (id: number) => {
    const res = await fetch(`/api/addresses?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      const data = await res.json();
      setAddresses(data.addresses || []);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#dfe2e7] pb-6">
        <div>
          <span className="font-mono text-[11px] font-medium tracking-[0.2em] text-[#5e6470] uppercase">
            Account & Addresses
          </span>
          <h1 className="mt-1 font-display text-3xl font-bold text-[#0b0c0e]">
            HELLO, {user.name.toUpperCase()}
          </h1>
          <p className="mt-1 text-xs text-[#5e6470]">{user.email}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/orders"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#d6d9e0] bg-white px-4 text-xs font-semibold text-[#0b0c0e] hover:border-[#0b0c0e]"
          >
            <Package className="h-4 w-4" />
            <span>Order History</span>
          </Link>
          {user.role === "admin" && (
            <Link
              href="/admin"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#0d0e11] px-4 text-xs font-semibold text-white"
            >
              <Shield className="h-4 w-4" />
              <span>Admin Dashboard</span>
            </Link>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#d6d9e0] bg-white px-4 text-xs font-semibold text-[#0b0c0e] hover:bg-[#eceef1]"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Personal Info & Password */}
        <div className="lg:col-span-5">
          <form
            onSubmit={handleSaveProfile}
            className="rounded-3xl border border-[#dfe2e7] bg-white p-6"
          >
            <div className="flex items-center gap-2 text-[#0b0c0e]">
              <UserIcon className="h-4 w-4" />
              <h2 className="font-display text-lg font-bold">
                Personal Details
              </h2>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#d6d9e0] bg-[#f6f7f9] px-3.5 text-sm"
                />
              </div>

              <div>
                <label className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                  Mobile Number
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#d6d9e0] bg-[#f6f7f9] px-3.5 text-sm"
                />
              </div>

              <div className="border-t border-[#eceef1] pt-4">
                <p className="font-mono text-[10px] font-semibold text-[#5e6470] uppercase">
                  Change Password (Optional)
                </p>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current password"
                  className="mt-2 min-h-[42px] w-full rounded-xl border border-[#d6d9e0] bg-[#f6f7f9] px-3.5 text-sm"
                />
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (min 6 chars)"
                  className="mt-2 min-h-[42px] w-full rounded-xl border border-[#d6d9e0] bg-[#f6f7f9] px-3.5 text-sm"
                />
              </div>

              {profileErr && (
                <p className="text-xs font-medium text-red-600">{profileErr}</p>
              )}
              {profileMsg && (
                <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                  <Check className="h-4 w-4" />
                  <span>{profileMsg}</span>
                </p>
              )}

              <button
                type="submit"
                className="min-h-[46px] w-full rounded-xl bg-[#0d0e11] text-xs font-semibold tracking-wider text-white uppercase hover:bg-[#262930]"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>

        {/* Right: Delivery Addresses */}
        <div className="lg:col-span-7">
          <div className="rounded-3xl border border-[#dfe2e7] bg-white p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[#0b0c0e]">
                <MapPin className="h-4 w-4" />
                <h2 className="font-display text-lg font-bold">
                  Saved Delivery Addresses
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAddrForm((v) => !v)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#0d0e11] px-4 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{showAddrForm ? "Cancel" : "Add Address"}</span>
              </button>
            </div>

            {showAddrForm && (
              <form
                onSubmit={handleAddAddress}
                className="mt-5 grid grid-cols-1 gap-3 rounded-2xl border border-[#dfe2e7] bg-[#f6f7f9] p-4 sm:grid-cols-2"
              >
                <input
                  type="text"
                  placeholder="Label (Home / Office)"
                  value={addrForm.label}
                  onChange={(e) =>
                    setAddrForm({ ...addrForm, label: e.target.value })
                  }
                  className="min-h-[42px] rounded-xl border border-[#d6d9e0] bg-white px-3 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="Recipient Full Name"
                  value={addrForm.recipientName}
                  onChange={(e) =>
                    setAddrForm({ ...addrForm, recipientName: e.target.value })
                  }
                  className="min-h-[42px] rounded-xl border border-[#d6d9e0] bg-white px-3 text-sm"
                />
                <input
                  type="tel"
                  required
                  placeholder="Mobile Number"
                  value={addrForm.phone}
                  onChange={(e) =>
                    setAddrForm({ ...addrForm, phone: e.target.value })
                  }
                  className="min-h-[42px] rounded-xl border border-[#d6d9e0] bg-white px-3 text-sm"
                />
                <input
                  type="text"
                  required
                  maxLength={6}
                  placeholder="6-Digit PIN Code"
                  value={addrForm.pincode}
                  onChange={(e) =>
                    setAddrForm({ ...addrForm, pincode: e.target.value })
                  }
                  className="min-h-[42px] rounded-xl border border-[#d6d9e0] bg-white px-3 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="House / Flat / Street (Line 1)"
                  value={addrForm.line1}
                  onChange={(e) =>
                    setAddrForm({ ...addrForm, line1: e.target.value })
                  }
                  className="min-h-[42px] rounded-xl border border-[#d6d9e0] bg-white px-3 text-sm sm:col-span-2"
                />
                <input
                  type="text"
                  placeholder="Area / Landmark (Optional)"
                  value={addrForm.line2}
                  onChange={(e) =>
                    setAddrForm({ ...addrForm, line2: e.target.value })
                  }
                  className="min-h-[42px] rounded-xl border border-[#d6d9e0] bg-white px-3 text-sm sm:col-span-2"
                />
                <input
                  type="text"
                  required
                  placeholder="City"
                  value={addrForm.city}
                  onChange={(e) =>
                    setAddrForm({ ...addrForm, city: e.target.value })
                  }
                  className="min-h-[42px] rounded-xl border border-[#d6d9e0] bg-white px-3 text-sm"
                />
                <select
                  value={addrForm.state}
                  onChange={(e) =>
                    setAddrForm({ ...addrForm, state: e.target.value })
                  }
                  className="min-h-[42px] rounded-xl border border-[#d6d9e0] bg-white px-3 text-sm"
                >
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>

                {addrErr && (
                  <p className="text-xs font-medium text-red-600 sm:col-span-2">
                    {addrErr}
                  </p>
                )}

                <button
                  type="submit"
                  className="min-h-[44px] rounded-xl bg-[#0d0e11] text-xs font-semibold tracking-wider text-white uppercase sm:col-span-2"
                >
                  Save Delivery Address
                </button>
              </form>
            )}

            <div className="mt-5 space-y-3">
              {addresses.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-[#cfd3db] p-6 text-center text-sm text-[#5e6470]">
                  No saved addresses yet. Add your Indian delivery address above.
                </p>
              ) : (
                addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className={`rounded-2xl border p-4 ${
                      addr.isDefault
                        ? "border-[#0b0c0e] bg-[#f6f7f9]"
                        : "border-[#dfe2e7] bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-[#0d0e11] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-white uppercase">
                            {addr.label}
                          </span>
                          {addr.isDefault && (
                            <span className="font-mono text-[10px] font-semibold text-[#0b0c0e] uppercase">
                              Default
                            </span>
                          )}
                        </div>
                        <p className="mt-2 font-display text-sm font-bold text-[#0b0c0e]">
                          {addr.recipientName} • {addr.phone}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-[#454a54]">
                          {addr.line1}
                          {addr.line2 ? `, ${addr.line2}` : ""}, {addr.city},{" "}
                          {addr.state} — {addr.pincode}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        {!addr.isDefault && (
                          <button
                            type="button"
                            onClick={() => handleSetDefault(addr)}
                            className="rounded-lg border border-[#d6d9e0] bg-white px-2.5 py-1 text-[11px] font-medium hover:border-[#0b0c0e]"
                          >
                            Set Default
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteAddress(addr.id)}
                          aria-label="Delete address"
                          className="p-1.5 text-[#888f9c] hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
