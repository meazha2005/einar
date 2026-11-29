import crypto from "crypto";

function requiredEnv(name: string): string {
  const val = process.env[name]?.trim();
  if (!val) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return val;
}

export function getDbConfig() {
  return {
    host: requiredEnv("DB_HOST"),
    port: Number(process.env.DB_PORT || 3306),
    user: requiredEnv("DB_USER"),
    password: requiredEnv("DB_PASS"),
    database: requiredEnv("DB_NAME"),
  };
}

export function getSmtpConfig() {
  return {
    host: requiredEnv("SMTP_HOST"),
    port: Number(process.env.SMTP_PORT || 587),
    user: requiredEnv("SMTP_USER"),
    pass: requiredEnv("SMTP_PASS"),
  };
}

export function getRazorpayConfig() {
  return {
    keyId: requiredEnv("RAZORPAY_KEY_ID"),
    keySecret: requiredEnv("RAZORPAY_KEY_SECRET"),
  };
}

export function getSessionSecret(): Uint8Array {
  const explicit = process.env.SESSION_SECRET?.trim();
  if (explicit && explicit.length >= 16) {
    return new TextEncoder().encode(explicit);
  }
  // Derive deterministic server-only 256-bit HMAC secret from existing env secrets
  const seed = `${process.env.RAZORPAY_KEY_SECRET || ""}|${process.env.DB_PASS || ""}|${process.env.SMTP_PASS || ""}|einar-session-v1`;
  const digest = crypto.createHash("sha256").update(seed).digest("hex");
  return new TextEncoder().encode(digest);
}

export function getPhpStorageConfig() {
  const uploadUrl =
    process.env.PHP_STORAGE_URL?.trim() || "https://ztoitech.com/einar/upload.php";
  const deleteUrl =
    process.env.PHP_STORAGE_DELETE_URL?.trim() ||
    uploadUrl.replace(/upload\.php(?:\?.*)?$/i, "delete.php");
  return {
    uploadUrl,
    deleteUrl,
    secret: requiredEnv("PHP_STORAGE_SECRET"),
  };
}
