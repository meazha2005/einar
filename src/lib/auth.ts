import crypto from "crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { getSessionSecret } from "./env";
import { ensureDatabaseReady } from "./bootstrap";
import { queryRows } from "./db";
import type { RowDataPacket } from "mysql2";

export const SESSION_COOKIE_NAME = "einar_session";

export interface SessionPayload {
  userId: number;
  email: string;
  name: string;
  role: "customer" | "admin";
  pwdVer?: string;
}

export function computePasswordFingerprint(passwordHash: string): string {
  return crypto
    .createHash("sha256")
    .update(passwordHash)
    .digest("hex")
    .slice(0, 16);
}

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: "customer" | "admin";
  isActive: boolean;
  createdAt: string;
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    userId: payload.userId,
    email: payload.email,
    name: payload.name,
    role: payload.role,
    ...(payload.pwdVer ? { pwdVer: payload.pwdVer } : {}),
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("14d")
    .sign(getSessionSecret());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSessionSecret());
    if (
      typeof payload.userId !== "number" ||
      typeof payload.email !== "string" ||
      (payload.role !== "customer" && payload.role !== "admin")
    ) {
      return null;
    }
    return {
      userId: payload.userId,
      email: payload.email,
      name: typeof payload.name === "string" ? payload.name : "",
      role: payload.role,
      pwdVer: typeof payload.pwdVer === "string" ? payload.pwdVer : undefined,
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(payload: SessionPayload): Promise<void> {
  const token = await signSessionToken(payload);
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const session = await verifySessionToken(token);
  if (!session) return null;

  await ensureDatabaseReady();
  interface UserRow extends RowDataPacket {
    id: number;
    name: string;
    email: string;
    phone: string | null;
    password_hash: string;
    role: "customer" | "admin";
    is_active: number;
    created_at: Date;
  }

  const rows = await queryRows<UserRow>(
    `SELECT id, name, email, phone, password_hash, role, is_active, created_at
     FROM einar_users
     WHERE id = ? LIMIT 1`,
    [session.userId]
  );

  const row = rows[0];
  if (!row || !row.is_active) return null;

  if (
    !session.pwdVer ||
    computePasswordFingerprint(row.password_hash) !== session.pwdVer
  ) {
    return null;
  }

  return {
    id: Number(row.id),
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    isActive: Boolean(row.is_active),
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export async function requireUser(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("UNAUTHORIZED");
  }
  return user;
}

export async function requireAdmin(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("UNAUTHORIZED");
  }
  if (user.role !== "admin") {
    throw new Error("FORBIDDEN");
  }
  return user;
}
