"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function AdminPopupRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/admin/hero-banners");
  }, [router]);

  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#0d0e11] border-t-transparent" />
    </div>
  );
}
