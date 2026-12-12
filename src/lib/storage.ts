import "server-only";
import { db } from "@/db";
import { upload } from "@/db/schema";

const ALLOWED = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);
const MAX_BYTES = 2 * 1024 * 1024;

/**
 * Stores an uploaded image and returns its public URL (/media/<id>).
 * Images live in the database, so uploads work the same locally and on hosts without a
 * persistent disk (Cloudflare Workers, Vercel). They are small: avatars and item icons.
 * Images uploaded before this change were written to public/uploads and still work.
 */
export async function saveImage(file: File, _folder: "blocks" | "avatars", uploadedBy?: string): Promise<string> {
  if (!ALLOWED.has(file.type)) throw new Error("Images must be PNG, JPEG, WebP or GIF.");
  if (file.size > MAX_BYTES) throw new Error("Images must be 2 MB or smaller.");
  const [row] = await db
    .insert(upload)
    .values({ contentType: file.type, data: Buffer.from(await file.arrayBuffer()), uploadedBy })
    .returning({ id: upload.id });
  return `/media/${row.id}`;
}
