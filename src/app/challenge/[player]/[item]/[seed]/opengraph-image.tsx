import { getChallenge } from "@/lib/referrals";
import { displayName } from "@/lib/session";
import { SHARE_IMAGE_SIZE, shareImage } from "@/lib/share-image";
import { formatTime } from "@/lib/time";

export const alt = "A Minecraft speedrun challenge on BlockSpeedRun";
export const size = SHARE_IMAGE_SIZE;
export const contentType = "image/png";
export const dynamic = "force-dynamic";

export default async function Image({ params }: { params: Promise<{ player: string; item: string; seed: string }> }) {
  const { player, item, seed } = await params;
  const challenge = seed === "random" || seed === "set" ? await getChallenge(player, item, seed) : null;
  if (!challenge) return new Response("Not found", { status: 404 });
  return shareImage({
    item: challenge.block,
    label: `You've been challenged · ${seed === "random" ? "Random" : "Set"} seed`,
    title: challenge.block.name,
    time: formatTime(challenge.run.timeMs),
    player: displayName(challenge.player),
    footer: "Can you beat it?",
  });
}
