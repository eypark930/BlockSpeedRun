import type { NextRequest } from "next/server";
import { apiJson, getRecentRunsForMod, parseLimit } from "@/lib/mod-api";

/** GET /api/v1/recent?limit=20[&seed=random|set]: the newest verified runs across every item and advancement. */
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const seed = sp.get("seed");
  const runs = await getRecentRunsForMod(
    request.nextUrl.origin,
    parseLimit(sp.get("limit"), 20, 100),
    seed === "random" || seed === "set" ? seed : undefined,
  );
  return apiJson({ runs });
}
