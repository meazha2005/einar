import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AdminShell } from "@/components/AdminShell";
import { getCurrentUser } from "@/lib/auth";

async function AdminServerGate({ children }: { children: React.ReactNode }) {
  await connection();
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?redirect=/admin");
  }
  if (user.role !== "admin") {
    redirect("/");
  }
  return <AdminShell>{children}</AdminShell>;
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#f6f7f9] p-6">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#0d0e11] border-t-transparent" />
        </div>
      }
    >
      <AdminServerGate>{children}</AdminServerGate>
    </Suspense>
  );
}
