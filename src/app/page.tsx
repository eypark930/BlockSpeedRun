import { CalendarDays, ChevronRight, Coins, Search, Trophy } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { BiomePanorama } from "@/components/biome-panorama";
import { BlockImage } from "@/components/block-image";
import { ItemTile } from "@/components/item-tile";
import { MigrationNotice } from "@/components/migration-notice";
import { PlayerChip, PlayerPodium, rankPlayers } from "@/components/player-ranks";
import { RunTime } from "@/components/run-time";
import { SeedTabs, parseSeedType } from "@/components/seed-tabs";
import type { SeedType } from "@/db/schema";
import { formatDay, getDailyChallenge, getTopThree, type DailyItem } from "@/lib/daily-challenge";
import { playerHref } from "@/lib/player-link";
import { getPlayerLeaderboard, getPopularRecords, getSiteStats, listBlocksPage } from "@/lib/queries";
import { displayName } from "@/lib/session";
import { formatTime } from "@/lib/time";
import {
  WEEKLY_BOUNTY,
  WEEKLY_SEED_TYPE,
  getWeeklyChallenge,
  getWeeklyTopThree,
  timeLeft,
  weekStart,
} from "@/lib/weekly-challenge";

const PODIUM_SIZE = 3;
/** The home page shows the top ten: ten items, and ten players. */
const TOP_COUNT = 10;

export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <div className="stack-lg">
      <BiomePanorama overlay={<MigrationNotice />}>
        <h1>Minecraft Item Speedruns</h1>
        <p>Race to obtain any Minecraft block or item. Submit your times, compete on leaderboards, and become the fastest.</p>
        <Suspense>
          <BountyLink />
        </Suspense>
        <div className="hero-seed">
          <Suspense>
            <SeedToggle searchParams={searchParams} />
          </Suspense>
        </div>
      </BiomePanorama>
      <Suspense fallback={<p className="muted">Loading items…</p>}>
        <Popular searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<p className="muted">Loading players…</p>}>
        <TopPlayers />
      </Suspense>
    </div>
  );
}

/** Points to this week's bounty, when there is one. */
async function BountyLink() {
  if (!(await getWeeklyChallenge())) return null;
  return (
    <a className="btn hero-bounty" href="#weekly">
      <Coins aria-hidden size={18} /> {WEEKLY_BOUNTY} weekly bounty <ChevronRight aria-hidden size={16} />
    </a>
  );
}

/** Picks which seed type the page shows. */
async function SeedToggle({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const seedType = parseSeedType((await searchParams).seed);
  return (
    <>
      <span className="hero-seed-label">World record times</span>
      <SeedTabs basePath="/" current={seedType} hrefs={{ random: "/", set: "/?seed=set" }} scroll={false} />
    </>
  );
}

async function Popular({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const sp = await searchParams;
  // Old links to the full list (?tab=all, ?category=…) are redirected in next.config.ts.
  const seedType = parseSeedType(sp.seed);
  const seedLabel = seedType === "random" ? "Random Seed" : "Set Seed";
  const [stats, result] = await Promise.all([
    getSiteStats(),
    listBlocksPage({ seedType, page: 1, pageSize: TOP_COUNT }),
  ]);
  // Popular lists only items someone has actually run.
  const blocks = result.items.filter((b) => b.runCount > 0);
  const grid = blocks.slice(PODIUM_SIZE);
  const blockHref = (id: string) => `/blocks/${id}${seedType === "set" ? "?seed=set" : ""}`;
  const browseHref = seedType === "set" ? "/leaderboards?seed=set" : "/leaderboards";

  return (
    <div id="items" className="stack-lg">
      <div className="stack">
        <form role="search" className="search" action="/leaderboards">
          <Search aria-hidden size={18} />
          <label className="grow">
            <span className="sr-only">Search items</span>
            <input type="search" name="q" placeholder="Search items, like Diamond or Oak Log" />
          </label>
          {seedType === "set" && <input type="hidden" name="seed" value={seedType} />}
          <button type="submit" className="btn-primary">Search</button>
        </form>
        <p className="faint">
          {stats.blocks.toLocaleString()} items · {stats.runs.toLocaleString()} {stats.runs === 1 ? "submission" : "submissions"}
        </p>
      </div>

      {blocks.length === 0 ? (
        <div className="panel stack-sm">
          <h2>No {seedLabel} runs yet</h2>
          <p className="muted">Once players submit {seedLabel} runs, the most popular items show up here.</p>
          <Link className="link" href={browseHref}>Browse all items</Link>
        </div>
      ) : (
        <>
          <Podium items={blocks.slice(0, PODIUM_SIZE)} seedType={seedType} blockHref={blockHref} />
          {grid.length > 0 && (
            <ul className="item-grid">
              {grid.map((b) => (
                <ItemTile key={b.id} item={b} href={blockHref(b.id)} />
              ))}
            </ul>
          )}
          <div className="pager">
            <p className="pager-summary">Top {blocks.length} by {seedLabel} submissions</p>
            <Link className="btn" href={browseHref}>
              Browse all {stats.blocks.toLocaleString()} items <ChevronRight size={16} aria-hidden />
            </Link>
          </div>
        </>
      )}
      <Suspense fallback={null}>
        <WeeklyChallenge />
      </Suspense>
      <Suspense fallback={null}>
        <DailyChallenge />
      </Suspense>
    </div>
  );
}

type Items = Awaited<ReturnType<typeof listBlocksPage>>["items"];

async function Podium({ items, seedType, blockHref }: { items: Items; seedType: SeedType; blockHref: (id: string) => string }) {
  const records = await getPopularRecords(items.map((item) => item.id), seedType);
  return (
    <section className="stack" aria-labelledby="popular-title">
      <h2 id="popular-title">Most popular runs</h2>
      <ol className="podium">
        {items.map((item, index) => {
          const record = records.find((r) => r.blockId === item.id);
          return (
            <li key={item.id} className="item-tile podium-step">
              <div className="podium-rank">
                <Trophy size={18} aria-hidden /> #{index + 1}
                <span>{item.runCount} {item.runCount === 1 ? "submission" : "submissions"}</span>
              </div>
              <BlockImage src={item.imageUrl} name={item.name} />
              <div className="item-body">
                <h3><Link href={blockHref(item.id)}>{item.name}</Link></h3>
                {record ? (
                  <>
                    <div className="item-time-row">
                      <span className="time">{formatTime(record.timeMs)}</span>
                      <abbr className="wr-tag" title="World record">WR</abbr>
                    </div>
                    <span className="muted">by {displayName(record, record.playerName)}</span>
                  </>
                ) : (
                  <div className="item-time-row">
                    <span className="open-wr">OPEN WR &rarr;</span>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

type TopRuns = Awaited<ReturnType<typeof getTopThree>>;

/**
 * A challenge's three places, open ones included, so there's something to chase.
 * `leader` marks first place, e.g. as the world record.
 */
function TopPlaces({ top, leader }: { top: TopRuns; leader: "wr" | "bounty" }) {
  const places = [0, 1, 2].map((i) => top[i] ?? null);
  return (
    <ol className="rows board daily-top">
      {places.map((r, i) =>
        r ? (
          <li key={r.run_id} className="rank-row no-slot">
            <span className="rank">{i === 0 ? <Trophy aria-label="1st" size={16} /> : i + 1}</span>
            <Link className="player" href={playerHref(r.user_id, r.player_name)}>
              {r.user_id ? displayName({ username: r.username, name: r.user_name }, r.player_name) : r.player_name}
            </Link>
            <Link href={`/runs/${r.run_id}`} className="row-link" aria-label={`${formatTime(r.time_ms)}, view run`}>
              <span className="row">
                {i === 0 && leader === "bounty" && <span className="badge badge-gold">{WEEKLY_BOUNTY}</span>}
                <RunTime ms={r.time_ms} wr={i === 0 && leader === "wr"} />
              </span>
            </Link>
          </li>
        ) : (
          <li key={`open-${i}`} className="rank-row no-slot is-open">
            <span className="rank">{i + 1}</span>
            <span className="faint">{top.length === 0 && i === 0 ? "Open. Be the first!" : "Open"}</span>
            <span className="time" aria-hidden>--</span>
          </li>
        ),
      )}
    </ol>
  );
}

/** Links a challenge's item to its leaderboard. */
function ChallengeItem({ item, seedType, linkLabel }: { item: DailyItem; seedType: SeedType; linkLabel: string }) {
  return (
    <Link className="daily-item" href={`/blocks/${item.id}${seedType === "set" ? "?seed=set" : ""}`}>
      <BlockImage src={item.imageUrl} name={item.name} size="lg" />
      <span className="stack-sm">
        <h3>Obtain {item.name}</h3>
        <span className="muted">{seedType === "set" ? "Set Seed" : "Random Seed"}</span>
        <span className="daily-go">{linkLabel} <ChevronRight aria-hidden size={15} /></span>
      </span>
    </Link>
  );
}

function SubmitChallengeRun({ itemId, seedType }: { itemId: string; seedType: SeedType }) {
  return (
    <Link
      className="btn btn-primary"
      style={{ justifySelf: "start" }}
      href={`/submit?item=${itemId}${seedType === "set" ? "&seed=set" : ""}`}
    >
      Submit a run
    </Link>
  );
}

/** This week's challenge and its bounty. Shows only in weeks an admin has scheduled. */
async function WeeklyChallenge() {
  const challenge = await getWeeklyChallenge();
  if (!challenge) return null;
  const { item, week } = challenge;
  const seedType = WEEKLY_SEED_TYPE;
  const top = await getWeeklyTopThree(week, item.id);
  return (
    <section id="weekly" className="daily weekly" aria-labelledby="weekly-title">
      <div className="row wrap spread">
        <h2 id="weekly-title" className="row"><Coins aria-hidden /> Weekly challenge</h2>
        <span className="faint">Week of {formatDay(week)} · ends {formatDay(weekStart(1))} at 00:00 UTC</span>
      </div>
      <div className="weekly-bounty">
        <p className="weekly-prize"><strong>{WEEKLY_BOUNTY} bounty</strong> for the fastest time</p>
        <p className="weekly-left"><span className="time">{timeLeft(week)}</span> left</p>
        <p className="faint">
          Goes to whoever holds the fastest verified Random Seed run on this item when the week ends. Runs from
          before this week count too, and a tie goes to whoever submitted first.
        </p>
      </div>
      <div className="daily-body">
        <ChallengeItem item={item} seedType={seedType} linkLabel="View leaderboard" />
        <div className="stack-sm">
          <h3 className="daily-top-title">Fastest runs</h3>
          <TopPlaces top={top} leader="bounty" />
          <SubmitChallengeRun itemId={item.id} seedType={seedType} />
        </div>
      </div>
    </section>
  );
}

/** Today's challenge: an item an admin planned for today, or a random one. */
async function DailyChallenge() {
  const challenge = await getDailyChallenge();
  if (!challenge) return null;
  const { item, seedType, date } = challenge;
  const top = await getTopThree(item.id, seedType);
  return (
    <section className="daily" aria-labelledby="daily-title">
      <div className="row wrap spread">
        <h2 id="daily-title" className="row"><CalendarDays aria-hidden /> Daily challenge</h2>
        <span className="faint">{formatDay(date)} · a new item every day at 00:00 UTC</span>
      </div>
      <div className="daily-body">
        <ChallengeItem item={item} seedType={seedType} linkLabel="View leaderboard" />
        <div className="stack-sm">
          <h3 className="daily-top-title">Current top 3</h3>
          <TopPlaces top={top} leader="wr" />
          <SubmitChallengeRun itemId={item.id} seedType={seedType} />
        </div>
      </div>
    </section>
  );
}

/** The ten players with the most world records, across both seed types, to give everyone a target. */
async function TopPlayers() {
  const all = rankPlayers(await getPlayerLeaderboard("combined"));
  if (all.length === 0) return null;
  const totalRecords = all.reduce((sum, p) => sum + p.records, 0);
  const top = all.slice(0, TOP_COUNT);
  const chasing = top.slice(PODIUM_SIZE);
  return (
    <section className="stack" aria-labelledby="top-players-title">
      <div className="row wrap spread">
        <h2 id="top-players-title">Top {top.length} players</h2>
        <Link className="btn" href="/players">
          Full player leaderboard <ChevronRight size={16} aria-hidden />
        </Link>
      </div>
      <PlayerPodium players={top} totalRecords={totalRecords} />
      {chasing.length > 0 && (
        <section className="tier tier-chasing" aria-labelledby="chasing-title">
          <header className="tier-head">
            <h3 id="chasing-title">
              {chasing.length === 1 ? `Rank ${PODIUM_SIZE + 1}` : `Ranks ${PODIUM_SIZE + 1}–${top.length}`}
            </h3>
          </header>
          <ol className="tier-chips">
            {chasing.map((p) => (
              <li key={p.key}>
                <PlayerChip player={p} />
              </li>
            ))}
          </ol>
        </section>
      )}
    </section>
  );
}
