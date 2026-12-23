import type { NextRequest } from "next/server";
import { apiJson, findBlockByAdvancementId, findBlockById, findBlockByItemId, getLeaderboardForMod, parseLimit, parseSeed } from "@/lib/mod-api";

/**
 * GET /api/v1/leaderboard?item=minecraft:clay_ball&seed=random&limit=50
 * (or ?advancement=minecraft:story/mine_diamond, or ?block=<site id>): the ranked board for one item
 * or advancement and seed type, plus its newest runs.
 */
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const itemId = sp.get("item")?.trim();
  const advancementId = sp.get("advancement")?.trim();
  const blockId = sp.get("block")?.trim();
  if (!itemId && !advancementId && !blockId) {
    return apiJson({ error: "Pass ?item=<minecraft id>, ?advancement=<minecraft id> or ?block=<site id>." }, { status: 400, maxAge: 0 });
  }

  const b = blockId
    ? await findBlockById(blockId)
    : advancementId
      ? await findBlockByAdvancementId(advancementId)
      : await findBlockByItemId(itemId!);
  if (!b) return apiJson({ error: `This ${advancementId ? "advancement" : "item"} is not on BlockSpeedRun.` }, { status: 404, maxAge: 60 });

  const board = await getLeaderboardForMod(request.nextUrl.origin, b, parseSeed(sp.get("seed")), parseLimit(sp.get("limit"), 50, 200));
  return apiJson(board);
}
