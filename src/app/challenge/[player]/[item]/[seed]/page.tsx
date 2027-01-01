import { ChevronRight, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { BlockImage } from "@/components/block-image";
import { ShareButtons } from "@/components/share-buttons";
import { StandingBadge } from "@/components/standing-badge";
import { SEED_TYPES, type SeedType } from "@/db/schema";
import { getBlock, getRunStanding } from "@/lib/queries";
import { goalEnd, goalPast } from "@/lib/advancements";
import { getChallenge } from "@/lib/referrals";
import { displayName, getCurrentUser } from "@/lib/session";
import { challengePath } from "@/lib/share-links";
import { formatTime } from "@/lib/time";
import { isHttpUrl } from "@/lib/video";

type Props = PageProps<"/challenge/[player]/[item]/[seed]">;

const isSeedType = (value: string): value is SeedType => (SEED_TYPES as readonly string[]).includes(value);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { player, item, seed } = await params;
  const challenge = isSeedType(seed) ? await getChallenge(player, item, seed) : null;
  // These are personal links, and the run's own page is the one worth finding in a search.
  const robots = { index: false };
  if (!challenge) return { title: "Challenge not found", robots };
  const time = formatTime(challenge.run.timeMs);
  return {
    title: `Can you beat ${time} on ${challenge.block.name}?`,
    description: `${displayName(challenge.player)} ${goalPast(challenge.block)} ${challenge.block.name} in ${time} in Minecraft and is challenging you to do it faster.`,
    robots,
  };
}

export default function ChallengePage(props: Props) {
  return (
    <Suspense fallback={<p className="muted">Loading challenge…</p>}>
      <Challenge {...props} />
    </Suspense>
  );
}

/** Where a challenge link leads. Opening it also sets the challenge cookie (see src/proxy.ts). */
async function Challenge({ params }: Props) {
  const { player, item, seed } = await params;
  if (!isSeedType(seed)) notFound();
  const boardHref = `/blocks/${item}${seed === "set" ? "?seed=set" : ""}`;
  const [challenge, me] = await Promise.all([getChallenge(player, item, seed), getCurrentUser()]);
  if (!challenge) {
    // The run was deleted or is under review; the item can still be raced.
    if (await getBlock(item)) redirect(boardHref);
    notFound();
  }
  const { run, block } = challenge;
  const [standing, mine] = await Promise.all([getRunStanding(run), me ? getChallenge(me.id, item, seed) : null]);
  const name = displayName(challenge.player);
  const time = formatTime(run.timeMs);
  const own = me?.id === challenge.player.id;
  const beaten = !own && mine !== null && mine.run.timeMs < run.timeMs;

  return (
    <div className="stack-lg">
      <header className="item-hero">
        <BlockImage src={block.imageUrl} name={block.name} size="lg" />
        <div className="stack-sm grow">
          <p className="muted">
            <Link className="player" href={`/profile/${challenge.player.id}`}>{name}</Link> {own ? "(you) set this challenge" : "challenges you"}
          </p>
          <h1>{block.advancementId ? "Complete" : "Get"} {block.name} faster than {time}</h1>
          <div className="row wrap">
            {standing && <StandingBadge standing={standing} />}
            <span className="faint">{seed === "random" ? "Random Seed" : "Set Seed"}</span>
          </div>
        </div>
      </header>

      {own ? (
        <section className="panel stack" aria-labelledby="own-heading">
          <h2 id="own-heading">This is your challenge</h2>
          <p className="muted">Send it to a friend. We&rsquo;ll tell you when they submit a run.</p>
          <ShareButtons path={challengePath(player, item, seed)} text={`I ${goalPast(block)} ${block.name} in ${time} in Minecraft. Can you beat it?`} />
        </section>
      ) : beaten ? (
        <section className="panel stack" aria-labelledby="beaten-heading">
          <h2 id="beaten-heading">You&rsquo;ve beaten it</h2>
          <p className="muted">
            Your best is <strong className="time">{formatTime(mine.run.timeMs)}</strong>. Send {name} your own challenge and see if they can take it back.
          </p>
          <ShareButtons path={challengePath(me!.id, item, seed)} text={`I ${goalPast(block)} ${block.name} in ${formatTime(mine.run.timeMs)} in Minecraft. Can you beat it?`} />
        </section>
      ) : (
        <section className="panel stack" aria-labelledby="how-heading">
          <h2 id="how-heading">How to take it on</h2>
          <ol className="steps">
            {seed === "random" ? (
              <li>Start recording, then create a new Minecraft world. The clock starts when the world loads.</li>
            ) : (
              <li>
                Start recording, then create a Minecraft world
                {run.seed ? <> with the seed <strong className="time">{run.seed}</strong></> : " with a seed you choose"}. The clock starts at your first input or movement.
              </li>
            )}
            <li>
              {block.advancementId ? <>Complete {block.name}</> : <>Get {block.name} into your inventory</>} as fast as you can. The clock
              stops when {goalEnd(block)}.
            </li>
            <li>Upload the video and submit your time. It goes on the leaderboard straight away.</li>
          </ol>
          <div className="row wrap">
            {me ? (
              <Link className="btn btn-primary" href={boardHref}>Submit your time <ChevronRight aria-hidden size={16} /></Link>
            ) : (
              <Link className="btn btn-primary" rel="nofollow" href={`/login?signup=1&next=${encodeURIComponent(boardHref)}`}>Sign up to submit your time</Link>
            )}
            {isHttpUrl(run.videoUrl) && (
              <a className="btn" href={run.videoUrl} target="_blank" rel="noreferrer"><ExternalLink aria-hidden size={15} /> Watch {name}&rsquo;s run</a>
            )}
            <Link className="btn btn-ghost" href="/rules">Read the rules</Link>
          </div>
        </section>
      )}
    </div>
  );
}
