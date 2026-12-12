import { uploadsBucket } from "@/lib/storage";

/**
 * Serves uploaded images from R2 on Cloudflare. Elsewhere uploads live in public/uploads,
 * which Next.js serves before reaching this route, so anything that gets here is missing.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const { key } = await params;
  const object = await uploadsBucket()?.get(key.join("/"));
  if (!object) return new Response("Not found", { status: 404 });

  return new Response(await object.arrayBuffer(), {
    headers: {
      "Content-Type": object.httpMetadata?.contentType ?? "application/octet-stream",
      // Every upload gets a new random name, so a stored file never changes.
      "Cache-Control": "public, max-age=31536000, immutable",
      ETag: object.httpEtag,
    },
  });
}
