import { getBlock, getBlockWorldRecords } from "@/lib/queries";
import { displayName } from "@/lib/session";
import { SHARE_IMAGE_SIZE, shareImage } from "@/lib/share-image";
import { formatTime } from "@/lib/time";

export const alt = "The world record on this leaderboard on BlockSpeedRun";
export const size = SHARE_IMAGE_SIZE;
export const contentType = "image/png";
export const dynamic = "force-dynamic";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [item, records] = await Promise.all([getBlock(id), getBlockWorldRecords(id)]);
  if (!item) return new Response("Not found", { status: 404 });
  // A link preview can't see ?seed=, so show the random seed record, or the set seed one if that's all there is.
  const wr = records.random ?? records.set;
  return shareImage({
    item,
    label: wr ? `World record · ${wr.seed_type === "random" ? "Random" : "Set"} seed` : "No record yet",
    title: item.name,
    time: wr ? formatTime(wr.time_ms) : undefined,
    player: wr ? displayName({ username: wr.username, name: wr.user_name }, wr.player_name) : undefined,
    footer: wr ? "Can you beat it?" : "The first run takes the record",
  });
}
