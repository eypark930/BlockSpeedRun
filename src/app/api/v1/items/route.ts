import type { NextRequest } from "next/server";
import { apiJson, listItemsForMod } from "@/lib/mod-api";

/**
 * GET /api/v1/items: every item on the site with its in-game id, and its world record and ten best
 * times on each seed type. Used by the Minecraft mod's item picker and end-of-run recap.
 */
export async function GET(request: NextRequest) {
  const items = await listItemsForMod(request.nextUrl.origin);
  return apiJson({ items }, { maxAge: 120 });
}
