import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

export const MAX_UPLOAD_BYTES = Number(process.env.MAX_UPLOAD_MB || 25) * 1024 * 1024;

export function uploadDir(): string {
  if (process.env.EDUVERSE_DEMO === "1" && !process.env.UPLOAD_DIR) {
    // Serverless demo: only the temp directory is writable, and it is per instance.
    return "/tmp/eduverse-uploads";
  }
  return process.env.UPLOAD_DIR || path.join(process.cwd(), "storage", "uploads");
}

const ALLOWED = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf",
  "text/plain",
  "text/markdown",
  "text/csv",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/zip",
  "video/mp4",
  "video/webm",
  "audio/mpeg",
  "audio/mp4"
]);

export type StoredFile = { url: string; name: string; size: number; mime: string };

function safeName(name: string): string {
  return name.replace(/[^\w.\- ]+/g, "_").slice(-80) || "file";
}

export async function saveUpload(file: File): Promise<StoredFile> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(`File is larger than ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} MB.`);
  }
  if (file.type && !ALLOWED.has(file.type)) {
    throw new Error(`File type ${file.type} is not allowed.`);
  }
  const dir = uploadDir();
  await fs.mkdir(dir, { recursive: true });
  const name = `${crypto.randomUUID()}-${safeName(file.name || "file")}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(path.join(dir, name), buffer);
  return { url: `/api/files/${encodeURIComponent(name)}`, name: file.name || name, size: file.size, mime: file.type || "application/octet-stream" };
}

export async function readUpload(name: string): Promise<{ buffer: Buffer; size: number } | null> {
  const clean = path.basename(name);
  const file = path.join(uploadDir(), clean);
  try {
    const buffer = await fs.readFile(file);
    return { buffer, size: buffer.length };
  } catch {
    return null;
  }
}

export function mimeFor(name: string): string {
  const ext = path.extname(name).toLowerCase();
  const map: Record<string, string> = {
    ".pdf": "application/pdf",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".txt": "text/plain",
    ".md": "text/markdown",
    ".csv": "text/csv",
    ".zip": "application/zip",
    ".mp4": "video/mp4",
    ".webm": "video/webm",
    ".mp3": "audio/mpeg"
  };
  return map[ext] || "application/octet-stream";
}
