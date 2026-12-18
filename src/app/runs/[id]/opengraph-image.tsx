import { getRun, getRunRank } from "@/lib/queries";
import { displayName } from "@/lib/session";
import { SHARE_IMAGE_SIZE, shareImage } from "@/lib/share-image";
import { formatTime } from "@/lib/time";

export const alt = "A Minecraft item speedrun on BlockSpeedRun";
export const size = SHARE_IMAGE_SIZE;
export const contentType = "image/png";
export const dynamic = "force-dynamic";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const row = await getRun((await params).id);
  // Reported, rejected and obsolete runs are off the leaderboards, so they get no picture either.
  if (!row || row.run.status !== "verified") return new Response("Not found", { status: 404 });
  const { run, block, player } = row;
  const rank = await getRunRank(run);
  const seed = run.seedType === "random" ? "Random" : "Set";
  return shareImage({
    item: block,
    label: `${rank === 1 ? "World record" : `Rank #${rank}`} · ${seed} seed`,
    title: block.name,
    time: formatTime(run.timeMs),
    player: displayName(player, run.playerName),
    footer: "Can you beat it?",
  });
}
