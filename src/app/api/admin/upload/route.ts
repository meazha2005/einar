import crypto from "crypto";
import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import { requireAdmin } from "@/lib/auth";
import { ensureDatabaseReady } from "@/lib/bootstrap";
import { executeSql, queryRows } from "@/lib/db";
import { getPhpStorageConfig } from "@/lib/env";
import { handleApiError } from "@/lib/apiHelpers";

export interface MediaFileRecord {
  id: number;
  fileName: string;
  originalName: string;
  fileUrl: string;
  relativePath: string;
  mimeType: string;
  sizeBytes: number;
  category: "product" | "popup" | "general";
  uploadedBy: number | null;
  createdAt: string;
}

interface RawMediaRow extends RowDataPacket {
  id: number;
  file_name: string;
  original_name: string;
  file_url: string;
  relative_path: string;
  mime_type: string;
  size_bytes: number;
  category: "product" | "popup" | "general";
  uploaded_by: number | null;
  created_at: Date;
}

const VALID_CATEGORIES = new Set(["product", "popup", "general"]);
const IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const GENERAL_MIMES = new Set([...IMAGE_MIMES, "application/pdf"]);

function mapMediaRow(r: RawMediaRow): MediaFileRecord {
  return {
    id: Number(r.id),
    fileName: r.file_name,
    originalName: r.original_name,
    fileUrl: r.file_url,
    relativePath: r.relative_path,
    mimeType: r.mime_type,
    sizeBytes: Number(r.size_bytes),
    category: r.category,
    uploadedBy: r.uploaded_by ? Number(r.uploaded_by) : null,
    createdAt: new Date(r.created_at).toISOString(),
  };
}

function signPayload(secret: string, sha256Hex: string) {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${sha256Hex.toLowerCase()}`)
    .digest("hex");
  return { timestamp, signature };
}

export async function GET(req: Request) {
  try {
    await requireAdmin();
    await ensureDatabaseReady();

    const { searchParams } = new URL(req.url);
    const category = searchParams.get("category")?.trim() || "";

    const where = VALID_CATEGORIES.has(category) ? "WHERE category = ?" : "";
    const params = VALID_CATEGORIES.has(category) ? [category] : [];

    const rows = await queryRows<RawMediaRow>(
      `SELECT id, file_name, original_name, file_url, relative_path, mime_type, size_bytes, category, uploaded_by, created_at
       FROM einar_media_files
       ${where}
       ORDER BY created_at DESC, id DESC
       LIMIT 200`,
      params
    );

    return NextResponse.json({ files: rows.map(mapMediaRow) });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const admin = await requireAdmin();
    await ensureDatabaseReady();

    const formData = await req.formData();
    const rawFile = formData.get("file");
    const rawCategory = String(formData.get("category") || "general").trim();
    const category = VALID_CATEGORIES.has(rawCategory)
      ? (rawCategory as "product" | "popup" | "general")
      : "general";

    if (!(rawFile instanceof File)) {
      return NextResponse.json(
        { error: "Please select a file to upload." },
        { status: 400 }
      );
    }

    const maxBytes =
      category === "general" ? 15 * 1024 * 1024 : 8 * 1024 * 1024;
    if (rawFile.size <= 0 || rawFile.size > maxBytes) {
      const mb = Math.round(maxBytes / (1024 * 1024));
      return NextResponse.json(
        { error: `File size must be between 1 byte and ${mb} MB.` },
        { status: 413 }
      );
    }

    const allowedMimes = category === "general" ? GENERAL_MIMES : IMAGE_MIMES;
    if (rawFile.type && !allowedMimes.has(rawFile.type)) {
      return NextResponse.json(
        {
          error:
            category === "general"
              ? "Only JPG, PNG, WebP, GIF images and PDF files are allowed."
              : "Only JPG, PNG, WebP, and GIF images are allowed.",
        },
        { status: 415 }
      );
    }

    const arrayBuffer = await rawFile.arrayBuffer();
    const fileBuffer = Buffer.from(arrayBuffer);
    const fileSha256 = crypto
      .createHash("sha256")
      .update(fileBuffer)
      .digest("hex");

    const { uploadUrl, secret } = getPhpStorageConfig();
    const { timestamp, signature } = signPayload(secret, fileSha256);

    const outboundForm = new FormData();
    outboundForm.append("category", category);
    outboundForm.append(
      "file",
      new Blob([fileBuffer], { type: rawFile.type || "application/octet-stream" }),
      rawFile.name || "upload.bin"
    );

    let phpResponse: Response;
    try {
      phpResponse = await fetch(uploadUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secret}`,
          "X-Einar-Timestamp": timestamp,
          "X-Einar-Signature": signature,
        },
        body: outboundForm,
        signal: AbortSignal.timeout(25000),
      });
    } catch (fetchErr) {
      const msg =
        fetchErr instanceof Error ? fetchErr.message : "Connection failed";
      return NextResponse.json(
        {
          error: `Could not reach PHP storage backend (${uploadUrl}): ${msg}`,
        },
        { status: 502 }
      );
    }

    const phpPayload = (await phpResponse.json().catch(() => null)) as {
      ok?: boolean;
      error?: string;
      fileName?: string;
      originalName?: string;
      relativePath?: string;
      url?: string;
      mimeType?: string;
      sizeBytes?: number;
    } | null;

    if (!phpResponse.ok || !phpPayload?.ok || !phpPayload.url) {
      const detail =
        phpPayload?.error ||
        `Upload server responded with HTTP ${phpResponse.status}. Ensure php-backend files are placed in ztoitech.com/einar/.`;
      return NextResponse.json({ error: detail }, { status: 502 });
    }

    const insertRes = await executeSql(
      `INSERT INTO einar_media_files
         (file_name, original_name, file_url, relative_path, mime_type, size_bytes, category, uploaded_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        phpPayload.fileName || rawFile.name,
        phpPayload.originalName || rawFile.name,
        phpPayload.url,
        phpPayload.relativePath || "",
        phpPayload.mimeType || rawFile.type || "application/octet-stream",
        Number(phpPayload.sizeBytes ?? rawFile.size),
        category,
        admin.id,
      ]
    );

    const savedRows = await queryRows<RawMediaRow>(
      `SELECT id, file_name, original_name, file_url, relative_path, mime_type, size_bytes, category, uploaded_by, created_at
       FROM einar_media_files WHERE id = ? LIMIT 1`,
      [insertRes.insertId]
    );

    const media = savedRows[0] ? mapMediaRow(savedRows[0]) : null;
    return NextResponse.json({ ok: true, media }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    await requireAdmin();
    await ensureDatabaseReady();

    const { searchParams } = new URL(req.url);
    const id = Number(searchParams.get("id"));
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "Invalid media ID." }, { status: 400 });
    }

    const rows = await queryRows<RawMediaRow>(
      `SELECT id, file_name, original_name, file_url, relative_path, mime_type, size_bytes, category, uploaded_by, created_at
       FROM einar_media_files WHERE id = ? LIMIT 1`,
      [id]
    );
    const row = rows[0];
    if (!row) {
      return NextResponse.json({ error: "Media record not found." }, { status: 404 });
    }

    if (row.relative_path) {
      const { deleteUrl, secret } = getPhpStorageConfig();
      const bodyStr = JSON.stringify({ relativePath: row.relative_path });
      const digest = crypto.createHash("sha256").update(bodyStr).digest("hex");
      const { timestamp, signature } = signPayload(secret, digest);

      try {
        const phpRes = await fetch(deleteUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${secret}`,
            "X-Einar-Timestamp": timestamp,
            "X-Einar-Signature": signature,
          },
          body: bodyStr,
          signal: AbortSignal.timeout(15000),
        });
        if (!phpRes.ok) {
          const d = await phpRes.json().catch(() => null);
          return NextResponse.json(
            { error: d?.error || `Remote delete returned HTTP ${phpRes.status}.` },
            { status: 502 }
          );
        }
      } catch (fetchErr) {
        const msg =
          fetchErr instanceof Error ? fetchErr.message : "Delete failed";
        return NextResponse.json(
          { error: `Could not reach PHP delete endpoint: ${msg}` },
          { status: 502 }
        );
      }
    }

    await executeSql(`DELETE FROM einar_media_files WHERE id = ?`, [id]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
