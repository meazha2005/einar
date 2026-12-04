import { NextResponse } from "next/server";

interface Bucket {
  count: number;
  resetAt: number;
}

declare global {
  var __einarRateLimitMap: Map<string, Bucket> | undefined;
}

function getStore(): Map<string, Bucket> {
  if (!globalThis.__einarRateLimitMap) {
    globalThis.__einarRateLimitMap = new Map<string, Bucket>();
  }
  return globalThis.__einarRateLimitMap;
}

export function getClientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  return "unknown";
}

/**
 * In-memory fixed-window rate limiter for auth, form, and email endpoints.
 * Returns a 429 NextResponse when the limit is exceeded, or null when allowed.
 */
export function enforceRateLimit(opts: {
  key: string;
  maxRequests: number;
  windowMs: number;
  message?: string;
}): NextResponse | null {
  const store = getStore();
  const now = Date.now();

  // Prune expired buckets lazily so memory stays bounded
  if (store.size > 2000) {
    for (const [k, b] of store.entries()) {
      if (b.resetAt <= now) {
        store.delete(k);
      }
    }
  }

  const existing = store.get(opts.key);
  if (!existing || existing.resetAt <= now) {
    store.set(opts.key, { count: 1, resetAt: now + opts.windowMs });
    return null;
  }

  existing.count += 1;
  if (existing.count > opts.maxRequests) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((existing.resetAt - now) / 1000)
    );
    return NextResponse.json(
      {
        error:
          opts.message ||
          "Too many requests. Please wait a moment and try again.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(retryAfterSec) },
      }
    );
  }

  return null;
}
