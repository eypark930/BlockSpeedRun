import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { R2Bucket } from "@cloudflare/workers-types";
import { getCloudflareContext } from "@opennextjs/cloudflare";

const ALLOWED = new Map([
  ["image/png", ".png"],
  ["image/jpeg", ".jpg"],
  ["image/webp", ".webp"],
  ["image/gif", ".gif"],
]);
const MAX_BYTES = 2 * 1024 * 1024;

/**
 * The R2 bucket that holds uploads when the site runs on Cloudflare (the UPLOADS binding in
 * wrangler.jsonc). Undefined under `next dev` and `next start`, which use public/uploads instead.
 */
export function uploadsBucket(): R2Bucket | undefined {
  try {
    return (getCloudflareContext().env as { UPLOADS?: R2Bucket }).UPLOADS;
  } catch {
    // Not running in a Cloudflare Worker.
    return undefined;
  }
}

/**
 * Stores an uploaded image and returns its public URL, /uploads/<folder>/<file>.
 * On Cloudflare it goes to R2 and is served by app/uploads/[...key]/route.ts;
 * elsewhere it is written to public/uploads and served as a static file.
 */
export async function saveImage(file: File, folder: "blocks" | "avatars"): Promise<string> {
  const ext = ALLOWED.get(file.type);
  if (!ext) throw new Error("Images must be PNG, JPEG, WebP or GIF.");
  if (file.size > MAX_BYTES) throw new Error("Images must be 2 MB or smaller.");
  const key = `${folder}/${crypto.randomUUID()}${ext}`;
  const bytes = await file.arrayBuffer();

  const bucket = uploadsBucket();
  if (bucket) {
    await bucket.put(key, bytes, { httpMetadata: { contentType: file.type } });
  } else {
    const dir = path.join(process.cwd(), "public", "uploads", folder);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(process.cwd(), "public", "uploads", key), Buffer.from(bytes));
  }
  return `/uploads/${key}`;
}
