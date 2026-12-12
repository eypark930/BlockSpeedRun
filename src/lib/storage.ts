import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const ALLOWED = new Map([
  ["image/png", ".png"],
  ["image/jpeg", ".jpg"],
  ["image/webp", ".webp"],
  ["image/gif", ".gif"],
]);
const MAX_BYTES = 2 * 1024 * 1024;

/**
 * Stores an uploaded image and returns its public URL.
 * Writes to public/uploads for local development; swap this function for an object store
 * (S3, R2, Vercel Blob…) when deploying to a host without a persistent disk.
 */
export async function saveImage(file: File, folder: "blocks" | "avatars"): Promise<string> {
  const ext = ALLOWED.get(file.type);
  if (!ext) throw new Error("Images must be PNG, JPEG, WebP or GIF.");
  if (file.size > MAX_BYTES) throw new Error("Images must be 2 MB or smaller.");
  const dir = path.join(process.cwd(), "public", "uploads", folder);
  await mkdir(dir, { recursive: true });
  const name = `${crypto.randomUUID()}${ext}`;
  await writeFile(path.join(dir, name), Buffer.from(await file.arrayBuffer()));
  return `/uploads/${folder}/${name}`;
}
