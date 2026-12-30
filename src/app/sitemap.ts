import type { MetadataRoute } from "next";
import { playerHref } from "@/lib/player-link";
import { getSitemapData } from "@/lib/queries";
import { SITE_URL } from "@/lib/site";

// Read from the database on each request. Built once, it would list only the build's demo data.
export const dynamic = "force-dynamic";

const PAGES = ["/", "/leaderboards", "/feed", "/players", "/rules", "/mod", "/submit"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { blocks, runs, userIds, playerNames } = await getSitemapData();

  // A block's page changed when its newest run arrived.
  const newestRun = new Map<string, number>();
  for (const r of runs) {
    const cur = newestRun.get(r.blockId);
    if (!cur || r.createdAtMs > cur) newestRun.set(r.blockId, r.createdAtMs);
  }

  const date = (ms: number | undefined) => (ms === undefined ? undefined : new Date(ms));
  return [
    ...PAGES.map((path) => ({ url: `${SITE_URL}${path}` })),
    ...blocks.map((b) => ({ url: `${SITE_URL}/blocks/${b.id}`, lastModified: date(newestRun.get(b.id)) })),
    ...runs.map((r) => ({ url: `${SITE_URL}/runs/${r.id}`, lastModified: date(r.createdAtMs) })),
    ...userIds.map((id) => ({ url: `${SITE_URL}${playerHref(id, "")}` })),
    ...playerNames.map((name) => ({ url: `${SITE_URL}${playerHref(null, name)}` })),
  ];
}
