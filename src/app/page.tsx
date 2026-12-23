import { CalendarDays, ChevronRight, CircleCheck, Coins, Search, Trophy, Users } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { BiomePanorama } from "@/components/biome-panorama";
import { BlockImage } from "@/components/block-image";
import { CompareCurve } from "@/components/compare-curve";
import { ItemTile } from "@/components/item-tile";
import { MigrationNotice } from "@/components/migration-notice";
import { PlayerCurve } from "@/components/player-curve";
import { PlayerChip, PlayerPodium, rankPlayers } from "@/components/player-ranks";
import { RunTime } from "@/components/run-time";
import { SeedTabs, parseSeedType } from "@/components/seed-tabs";
import type { SeedType } from "@/db/schema";
import { formatDay, getDailyChallenge, getDayRuns, getTopThree, type DailyItem, type DayRun } from "@/lib/daily-challenge";
import { playerHref } from "@/lib/player-link";
import { sharedPlaces } from "@/lib/places";
import { goalNoun, goalVerb } from "@/lib/advancements";
import { getBlockWorldRecords, getFirstRunId, getPlayerLeaderboard, getPlayerStandings, getPopularRecords, getSiteStats, listBlocksPage } from "@/lib/queries";
import { displayName, getCurrentUser } from "@/lib/session";
import { formatTime } from "@/lib/time";
import {
  WEEKLY_BOUNTY,
  WEEKLY_SEED_TYPE,
  getWeeklyChallenge,
  getWeeklyMinRuns,
  getWeekRuns,
  getWeeklyTopThree,
  runsLabel,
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
        <p>Race to obtain any Minecraft block or item, or complete any advancement. Submit your times, compete on leaderboards, and become the fastest.</p>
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
            <span className="sr-only">Search items and advancements</span>
            <input type="search" name="q" placeholder="Search items and advancements" />
          </label>
          {seedType === "set" && <input type="hidden" name="seed" value={seedType} />}
          <button type="submit" className="btn-primary">Search</button>
        </form>
        <p className="faint">
          {stats.items.toLocaleString()} items · {stats.advancements.toLocaleString()} advancements · {stats.runs.toLocaleString()} {stats.runs === 1 ? "submission" : "submissions"}
        </p>
      </div>

      {blocks.length === 0 ? (
        <div className="panel stack-sm">
          <h2>No {seedLabel} runs yet</h2>
          <p className="muted">Once players submit {seedLabel} runs, the most popular items and advancements show up here.</p>
          <Link className="link" href={browseHref}>Browse all items and advancements</Link>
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
              Browse all items and advancements <ChevronRight size={16} aria-hidden />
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
 * `leader` marks first place, e.g. as the world record. Equal times share a place, but the bounty
 * only goes to the first to submit. `firstRunId` is the item's first recorded run, which gets the OG tag.
 */
function TopPlaces({ top, leader, firstRunId }: { top: TopRuns; leader: "wr" | "bounty" | "none"; firstRunId: string | null }) {
  const slots = [0, 1, 2].map((i) => top[i] ?? null);
  const places = sharedPlaces(top.map((r) => r.time_ms));
  return (
    <ol className="rows board daily-top">
      {slots.map((r, i) =>
        r ? (
          <li key={r.run_id} className="rank-row no-slot" data-place={places[i]}>
            <span className="rank">{places[i] === 1 ? <Trophy aria-label="1st" size={16} /> : places[i]}</span>
            <Link className="player" href={playerHref(r.user_id, r.player_name)}>
              {r.user_id ? displayName({ username: r.username, name: r.user_name }, r.player_name) : r.player_name}
            </Link>
            <Link href={`/runs/${r.run_id}`} className="row-link" aria-label={`${formatTime(r.time_ms)}, view run`}>
              <span className="row">
                {i === 0 && leader === "bounty" && <span className="badge badge-gold">{WEEKLY_BOUNTY}</span>}
                <RunTime ms={r.time_ms} wr={leader === "wr" && places[i] === 1 && (i === 0 || "tied")} og={r.run_id === firstRunId} />
              </span>
            </Link>
          </li>
        ) : (
          <li key={`open-${i}`} className="rank-row no-slot is-open" data-place={i + 1}>
            <span className="rank">{i + 1}</span>
            <span className="faint">{top.length === 0 && i === 0 ? "Open. Be the first!" : "Open"}</span>
            <span className="time" aria-hidden>--</span>
          </li>
        ),
      )}
    </ol>
  );
}

type WorldRecords = Awaited<ReturnType<typeof getBlockWorldRecords>>;
type NamedRun = { user_id: string | null; username: string | null; user_name: string | null; player_name: string };

const runnerName = (r: NamedRun) =>
  r.user_id ? displayName({ username: r.username, name: r.user_name }, r.player_name) : r.player_name;

/** A period's runs as the "how you compare" curve takes them, marking the viewer's own. */
const curveRunners = (runs: DayRun[], viewerId: string | null) =>
  runs.map((r) => ({
    runId: r.run_id,
    timeMs: r.time_ms,
    name: runnerName(r),
    you: viewerId !== null && r.user_id === viewerId,
  }));

/**
 * A challenge's item. Its icon and name link to the item's leaderboard. With `records`, it also
 * lists the item's world record on both seed types, each linking to its run and player, and
 * `when` ("Today", "This week") says when the challenge's seed type applies.
 */
function ChallengeItem({
  item,
  seedType,
  linkLabel,
  records,
  when,
}: {
  item: DailyItem;
  seedType: SeedType;
  linkLabel: string;
  records?: WorldRecords;
  when?: string;
}) {
  const href = `/blocks/${item.id}${seedType === "set" ? "?seed=set" : ""}`;
  return (
    <div className="daily-item">
      <Link className="daily-icon" href={href} aria-label={`${item.name} leaderboard`}>
        <BlockImage src={item.imageUrl} name={item.name} size="lg" />
      </Link>
      <div className="stack-sm">
        <h3>
          <Link href={href}>{goalVerb(item)} {item.name}</Link>
        </h3>
        <span className="muted">{when ? `${when} on ` : ""}{seedType === "set" ? "Set Seed" : "Random Seed"}</span>
        {records && (
          <dl className="daily-wrs">
            {(["random", "set"] as const).map((s) => {
              const wr = records[s];
              return (
                <div key={s} className={s === seedType ? "is-today" : undefined}>
                  <dt>{s === "set" ? "Set Seed" : "Random Seed"} WR</dt>
                  <dd>
                    {wr ? (
                      <>
                        <Link href={`/runs/${wr.run_id}`} className="daily-wr-time" aria-label={`${formatTime(wr.time_ms)}, view run`}>
                          <RunTime ms={wr.time_ms} />
                        </Link>
                        <Link className="daily-wr-player" href={playerHref(wr.user_id, wr.player_name)}>
                          {runnerName(wr)}
                        </Link>
                      </>
                    ) : (
                      <span className="faint">None yet</span>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        )}
        <Link className="daily-go" href={href}>
          {linkLabel} <ChevronRight aria-hidden size={15} />
        </Link>
      </div>
    </div>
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

/**
 * The bounty's minimum: how many runs the item needs this week for the bounty to pay out, and how
 * many it has so far.
 */
function MinimumRuns({ runs, minRuns }: { runs: number; minRuns: number }) {
  const reached = runs >= minRuns;
  const toGo = minRuns - runs;
  return (
    <div className={reached ? "weekly-min is-reached" : "weekly-min"}>
      <p className="row">
        {reached ? <CircleCheck aria-hidden size={18} /> : <Users aria-hidden size={18} />}
        <span>
          <strong>{reached ? "Minimum reached." : `Needs at least ${runsLabel(minRuns)} this week to pay out.`}</strong>{" "}
          {reached
            ? `${runsLabel(runs)} this week, so the bounty will be paid.`
            : runs === 0
              ? "No runs yet this week."
              : `${runsLabel(runs)} this week so far, ${toGo} more needed.`}
        </span>
      </p>
      <progress max={minRuns} value={Math.min(runs, minRuns)} aria-label={`${runs} of ${runsLabel(minRuns)} needed for the bounty`} />
    </div>
  );
}

/**
 * This week's challenge and its bounty. Shows only in weeks an admin has scheduled. Its curve
 * counts the runs submitted this week, though older runs can still win the bounty. The bounty
 * pays out only if the item gets the minimum number of runs this week.
 */
async function WeeklyChallenge() {
  const challenge = await getWeeklyChallenge();
  if (!challenge) return null;
  const { item, week } = challenge;
  const seedType = WEEKLY_SEED_TYPE;
  const [top, records, weekRuns, viewer, minRuns, firstRunId] = await Promise.all([
    getWeeklyTopThree(week, item.id),
    getBlockWorldRecords(item.id),
    getWeekRuns(week, item.id),
    getCurrentUser(),
    getWeeklyMinRuns(),
    getFirstRunId(item.id, seedType),
  ]);
  const reached = weekRuns.length >= minRuns;
  return (
    <section id="weekly" className="daily weekly" aria-labelledby="weekly-title">
      <div className="row wrap spread">
        <h2 id="weekly-title" className="row"><Coins aria-hidden /> Weekly challenge</h2>
        <span className="faint">Week of {formatDay(week)} · ends {formatDay(weekStart(1))} at 00:00 UTC</span>
      </div>
      <div className="weekly-bounty">
        <p className="weekly-prize"><strong>{WEEKLY_BOUNTY} bounty</strong> for the fastest time</p>
        <p className="weekly-left"><span className="time">{timeLeft(week)}</span> left</p>
        <MinimumRuns runs={weekRuns.length} minRuns={minRuns} />
        <p className="faint">
          Goes to whoever holds the fastest verified Random Seed run on this {goalNoun(item)} when the week ends, as long
          as it gets at least {runsLabel(minRuns)} this week. Each player&rsquo;s best run counts once toward the{" "}
          {minRuns}, and only runs submitted this week count. Older runs can still win, and a tie goes to whoever
          submitted first.
        </p>
      </div>
      <div className="daily-body">
        <ChallengeItem item={item} seedType={seedType} linkLabel="View leaderboard" records={records} when="This week" />
        <div className="stack-sm">
          <h3 className="daily-top-title">Fastest runs</h3>
          <TopPlaces top={top} leader={reached ? "bounty" : "none"} firstRunId={firstRunId} />
          <SubmitChallengeRun itemId={item.id} seedType={seedType} />
        </div>
      </div>
      <CompareCurve id="weekly" period="week" runners={curveRunners(weekRuns, viewer?.id ?? null)} signedIn={viewer !== null} />
    </section>
  );
}

/**
 * Today's challenge: an item an admin planned for today, or a random one. Shows the item's world
 * records on both seed types, its top 3, and a curve of today's runs that tells a signed-in runner
 * what share of them they beat.
 */
async function DailyChallenge() {
  const challenge = await getDailyChallenge();
  if (!challenge) return null;
  const { item, seedType, date } = challenge;
  const [top, records, dayRuns, viewer, firstRunId] = await Promise.all([
    getTopThree(item.id, seedType),
    getBlockWorldRecords(item.id),
    getDayRuns(item.id, seedType, date),
    getCurrentUser(),
    getFirstRunId(item.id, seedType),
  ]);
  return (
    <section className="daily" aria-labelledby="daily-title">
      <div className="row wrap spread">
        <h2 id="daily-title" className="row"><CalendarDays aria-hidden /> Daily challenge</h2>
        <span className="faint">{formatDay(date)} · a new challenge every day at 00:00 UTC</span>
      </div>
      <div className="daily-body">
        <ChallengeItem item={item} seedType={seedType} linkLabel="View leaderboard" records={records} when="Today" />
        <div className="stack-sm">
          <h3 className="daily-top-title">Current top 3</h3>
          <TopPlaces top={top} leader="wr" firstRunId={firstRunId} />
          <SubmitChallengeRun itemId={item.id} seedType={seedType} />
        </div>
      </div>
      <CompareCurve id="daily" period="day" runners={curveRunners(dayRuns, viewer?.id ?? null)} signedIn={viewer !== null} />
    </section>
  );
}

/**
 * The ten players with the most world records, across both seed types, to give everyone a target,
 * and below them where you stand among every player.
 */
async function TopPlayers() {
  const [players, standings, viewer] = await Promise.all([getPlayerLeaderboard("combined"), getPlayerStandings(), getCurrentUser()]);
  const all = rankPlayers(players);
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
      {standings.length > 0 && (
        <section className="panel item-compare" aria-label="How you compare">
          <PlayerCurve standings={standings} for={{ kind: "board", viewerId: viewer?.id ?? null }} />
        </section>
      )}
    </section>
  );
}
