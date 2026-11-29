import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { ZodError } from "zod";

const NETWORK_CODES = new Set([
  "ETIMEDOUT",
  "ECONNREFUSED",
  "ECONNRESET",
  "ENETUNREACH",
  "EHOSTUNREACH",
  "EAI_AGAIN",
  "PROTOCOL_CONNECTION_LOST",
]);

export function safeParseJson<T>(val: unknown, fallback: T): T {
  if (val && typeof val === "object") return val as T;
  if (typeof val === "string") {
    try {
      return JSON.parse(val) as T;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

export function handleApiError(err: unknown) {
  unstable_rethrow(err);

  if (err instanceof ZodError) {
    return NextResponse.json(
      { error: err.issues[0]?.message || "Invalid input provided." },
      { status: 400 }
    );
  }

  if (err instanceof Error) {
    if (err.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { error: "Please sign in to continue." },
        { status: 401 }
      );
    }
    if (err.message === "FORBIDDEN") {
      return NextResponse.json(
        { error: "Admin access is required." },
        { status: 403 }
      );
    }
  }

  const mysqlErr = err as { code?: string };
  if (mysqlErr?.code === "ER_DUP_ENTRY") {
    return NextResponse.json(
      { error: "A record with this unique value (email, slug, or SKU) already exists." },
      { status: 409 }
    );
  }

  if (mysqlErr?.code && NETWORK_CODES.has(mysqlErr.code)) {
    return NextResponse.json(
      { error: "Database connection timed out. Please try again in a moment." },
      { status: 503 }
    );
  }

  console.error("API Error:", err);
  return NextResponse.json(
    { error: "Something went wrong. Please try again." },
    { status: 500 }
  );
}
