"use client";

export interface PaymentGatewayModalSuccess {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface GatewayInstance {
  open: () => void;
  on: (
    event: string,
    cb: (resp: { error?: { description?: string } }) => void
  ) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => GatewayInstance;
  }
}

const CHECKOUT_SCRIPT_SRC = "https://checkout.razorpay.com/v1/checkout.js";
let scriptPromise: Promise<boolean> | null = null;

export function loadGatewayScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${CHECKOUT_SCRIPT_SRC}"]`
    );
    if (existing) {
      if (window.Razorpay) {
        resolve(true);
        return;
      }
      existing.addEventListener("load", () => resolve(Boolean(window.Razorpay)), {
        once: true,
      });
      existing.addEventListener(
        "error",
        () => {
          scriptPromise = null;
          resolve(false);
        },
        { once: true }
      );
      window.setTimeout(() => {
        if (window.Razorpay) resolve(true);
      }, 2500);
      return;
    }

    const script = document.createElement("script");
    script.src = CHECKOUT_SCRIPT_SRC;
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => {
      scriptPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });

  return scriptPromise;
}

function normalizePhoneForCheckout(phone: string | null | undefined): string {
  const digits = String(phone || "").replace(/[^0-9+]/g, "");
  if (!digits) return "";
  if (digits.startsWith("+")) return digits;
  if (digits.length === 10) return `+91${digits}`;
  return digits;
}

async function verifyPaymentWithRetry(payload: {
  orderId: number;
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
  sessionId?: string;
}): Promise<{ ok: boolean; error?: string }> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch("/api/checkout/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        return { ok: true };
      }
      if (attempt === 1) {
        return {
          ok: false,
          error:
            data?.error ||
            "Payment could not be verified automatically. Please refresh orders.",
        };
      }
    } catch {
      if (attempt === 1) {
        return {
          ok: false,
          error: "Network interruption while confirming payment.",
        };
      }
      await new Promise((r) => setTimeout(r, 450));
    }
  }
  return { ok: false, error: "Payment verification failed." };
}

export async function openSecurePaymentModal(opts: {
  keyId: string;
  amountPaise: number;
  currency: string;
  orderId: number;
  orderNumber: string;
  gatewayOrderId: string;
  prefill: {
    name?: string | null;
    email?: string | null;
    contact?: string | null;
  };
  sessionId?: string;
  onSuccess: () => Promise<void> | void;
  onError: (message: string) => void;
  onCancel?: () => Promise<void> | void;
}): Promise<void> {
  const loaded = await loadGatewayScript();
  if (!loaded || !window.Razorpay) {
    opts.onError(
      "Secure payment sheet could not load. Please check your internet connection and try again."
    );
    return;
  }

  const absLogo =
    typeof window !== "undefined"
      ? `${window.location.origin}/brand/einar-emblem-dark.png`
      : "/brand/einar-emblem-dark.png";

  const instance = new window.Razorpay({
    key: opts.keyId,
    amount: opts.amountPaise,
    currency: opts.currency,
    name: "EINAR™ India",
    description: `Order ${opts.orderNumber}`,
    image: absLogo,
    order_id: opts.gatewayOrderId,
    prefill: {
      name: opts.prefill.name || "",
      email: opts.prefill.email || "",
      contact: normalizePhoneForCheckout(opts.prefill.contact),
    },
    retry: {
      enabled: true,
      max_count: 3,
    },
    theme: { color: "#0d0e11" },
    handler: async (resp: PaymentGatewayModalSuccess) => {
      const verifyResult = await verifyPaymentWithRetry({
        orderId: opts.orderId,
        razorpay_order_id: resp.razorpay_order_id,
        razorpay_payment_id: resp.razorpay_payment_id,
        razorpay_signature: resp.razorpay_signature,
        sessionId: opts.sessionId,
      });

      if (verifyResult.ok) {
        await opts.onSuccess();
        return;
      }

      // Fallback authoritative gateway reconciliation
      try {
        const syncRes = await fetch("/api/checkout/sync-order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ orderId: opts.orderId }),
        });
        const syncData = await syncRes.json().catch(() => null);
        if (syncRes.ok && syncData?.paid) {
          await opts.onSuccess();
          return;
        }
      } catch {
        // ignore fallback sync error
      }

      opts.onError(
        verifyResult.error ||
          "Payment verification could not complete. Please check Order History."
      );
    },
    modal: {
      confirm_close: true,
      escape: true,
      ondismiss: async () => {
        // Check once with server in case UPI / 3DS settled right before closing
        try {
          const syncRes = await fetch("/api/checkout/sync-order", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ orderId: opts.orderId }),
          });
          const syncData = await syncRes.json().catch(() => null);
          if (syncRes.ok && syncData?.paid) {
            await opts.onSuccess();
            return;
          }
        } catch {
          // ignore silent check error
        }
        if (opts.onCancel) {
          await opts.onCancel();
        }
      },
    },
  });

  instance.on("payment.failed", (resp) => {
    opts.onError(
      resp?.error?.description ||
        "Payment was declined or cancelled. You can try again."
    );
  });

  instance.open();
}
