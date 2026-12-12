import { eq } from "drizzle-orm";
import { db } from "@/db";
import { upload } from "@/db/schema";

/** Serves an uploaded image. Each upload gets a new id, so responses never change and cache forever. */
export async function GET(_req: Request, ctx: RouteContext<"/media/[id]">) {
  const { id } = await ctx.params;
  const [row] = await db
    .select({ contentType: upload.contentType, data: upload.data })
    .from(upload)
    .where(eq(upload.id, id))
    .limit(1);
  if (!row) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(row.data), {
    headers: {
      "Content-Type": row.contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
