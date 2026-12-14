import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { clearWeeklyChallenge, saveWeeklyChallenge } from "@/app/actions";
import { ActionForm, ConfirmButton } from "@/components/action-form";
import { BlockImage } from "@/components/block-image";
import { RunTime } from "@/components/run-time";
import { DATE_PATTERN, formatDay, type DailyItem } from "@/lib/daily-challenge";
import { playerHref } from "@/lib/player-link";
import { getAllBlockIdsAndNames } from "@/lib/queries";
import { displayName, requireAdmin } from "@/lib/session";
import {
  WEEKLY_BOUNTY,
  getPastWeeks,
  getWeeklySchedule,
  getWeeklyTopThree,
  weekEnd,
  weekStart,
} from "@/lib/weekly-challenge";

export const metadata: Metadata = { title: "Manage weekly challenge" };

/** How many weeks the overview shows, starting with this one. */
const UPCOMING_WEEKS = 8;
/** The form offers this week and a year of weeks after it. */
const PLANNABLE_WEEKS = 53;

export default function AdminWeeklyPage({ searchParams }: PageProps<"/admin/weekly">) {
  return (
    <Suspense fallback={<p className="muted">Loading the schedule…</p>}>
      <WeeklyManager searchParams={searchParams} />
    </Suspense>
  );
}

const weekLabel = (week: string) => `Week of ${formatDay(week)}, ${week.slice(0, 4)}`;

function ItemSlot({ item }: { item: DailyItem | null }) {
  return item ? <BlockImage src={item.imageUrl} name={item.name} size="sm" /> : <span className="slot slot-sm slot-empty" />;
}

async function WeeklyManager({ searchParams }: Pick<PageProps<"/admin/weekly">, "searchParams">) {
  await requireAdmin();
  const sp = await searchParams;
  const [schedule, items] = await Promise.all([getWeeklySchedule(weekStart()), getAllBlockIdsAndNames()]);
  /** Each scheduled week's item. A week whose item was deleted counts as not scheduled. */
  const planned = new Map(schedule.flatMap((w) => (w.item?.id ? [[w.week, w.item] as const] : [])));

  const weeks = Array.from({ length: UPCOMING_WEEKS }, (_, i) => weekStart(i));
  const later = [...planned].filter(([week]) => week > weeks[weeks.length - 1]);

  // The form edits ?week= when given, otherwise the first week that isn't scheduled yet.
  const plannable = Array.from({ length: PLANNABLE_WEEKS }, (_, i) => weekStart(i));
  const requested = typeof sp.week === "string" && DATE_PATTERN.test(sp.week) && plannable.includes(sp.week) ? sp.week : null;
  const formWeek = requested ?? plannable.find((w) => !planned.has(w)) ?? plannable[0];
  const editing = planned.get(formWeek);

  return (
    <div className="stack">
      <section className="stack panel" id="plan" aria-labelledby="plan-heading">
        <h2 id="plan-heading">{editing ? `Change the week of ${formatDay(formWeek)}` : "Schedule a week"}</h2>
        <p className="faint">
          Weeks run Monday to Monday on UTC. A week has a challenge and a {WEEKLY_BOUNTY} bounty only if you give it an
          item. The bounty goes to the fastest verified Random Seed run on that item when the week ends, older runs
          included.
        </p>
        <ActionForm key={formWeek} action={saveWeeklyChallenge} submitLabel="Save" successMessage="Saved." className="row wrap daily-form">
          <label>
            Week
            <select name="week" defaultValue={formWeek}>
              {plannable.map((w, i) => (
                <option key={w} value={w}>
                  {weekLabel(w)}
                  {i === 0 ? " (this week)" : i === 1 ? " (next week)" : ""}
                </option>
              ))}
            </select>
          </label>
          <label className="grow">
            Item
            <input name="item" list="weekly-items" required autoComplete="off" defaultValue={editing?.name ?? ""} />
          </label>
        </ActionForm>
        <datalist id="weekly-items">
          {items.map((b) => (
            <option key={b.id} value={b.name} />
          ))}
        </datalist>
      </section>

      <section className="stack" aria-labelledby="upcoming-heading">
        <h2 id="upcoming-heading">Next {UPCOMING_WEEKS} weeks</h2>
        <ul className="rows">
          {weeks.map((week, i) => {
            const item = planned.get(week) ?? null;
            return (
              <li key={week} className="row wrap panel daily-day">
                <ItemSlot item={item} />
                <div className="stack-sm grow">
                  <span className="faint">
                    {i === 0 ? "This week · " : i === 1 ? "Next week · " : ""}
                    {formatDay(week)}
                  </span>
                  <span>{item ? <strong>{item.name}</strong> : <span className="muted">No challenge</span>}</span>
                </div>
                {item && <span className="badge badge-grass">Planned</span>}
                <Link className="btn btn-sm" href={`/admin/weekly?week=${week}#plan`}>{item ? "Change" : "Pick item"}</Link>
                {item && (
                  <form action={clearWeeklyChallenge.bind(null, week)}>
                    <ConfirmButton label="Remove" confirm={`Remove the challenge and bounty for the week of ${formatDay(week)}?`} />
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {later.length > 0 && (
        <section className="stack" aria-labelledby="later-heading">
          <h2 id="later-heading">Planned further ahead</h2>
          <ul className="rows">
            {later.map(([week, item]) => (
              <li key={week} className="row wrap panel daily-day">
                <ItemSlot item={item} />
                <div className="stack-sm grow">
                  <span className="faint">{weekLabel(week)}</span>
                  <strong>{item.name}</strong>
                </div>
                <Link className="btn btn-sm" href={`/admin/weekly?week=${week}#plan`}>Change</Link>
                <form action={clearWeeklyChallenge.bind(null, week)}>
                  <ConfirmButton label="Remove" confirm={`Remove the challenge and bounty for the week of ${formatDay(week)}?`} />
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Suspense fallback={<p className="muted">Loading past winners…</p>}>
        <PastWinners />
      </Suspense>
    </div>
  );
}

/** Who won the last few weeks, so an admin knows whom to pay. */
async function PastWinners() {
  const weeks = await getPastWeeks();
  if (weeks.length === 0) return null;
  const winners = await Promise.all(
    weeks.map(async (w) => (w.item?.id ? (await getWeeklyTopThree(w.week, w.item.id))[0] : undefined)),
  );
  return (
    <section className="stack" aria-labelledby="winners-heading">
      <h2 id="winners-heading">Past winners</h2>
      <p className="faint">Watch the video before paying: runs go live without review, and can still be edited or reported.</p>
      <ul className="rows">
        {weeks.map((w, i) => {
          const win = winners[i];
          const item = w.item?.id ? w.item : null;
          return (
            <li key={w.week} className="row wrap panel daily-day">
              <ItemSlot item={item} />
              <div className="stack-sm grow">
                <span className="faint">{weekLabel(w.week)}</span>
                <strong>{item?.name ?? "Item deleted"}</strong>
              </div>
              {win ? (
                <>
                  {win.edited_at !== null && win.edited_at >= weekEnd(w.week) && (
                    <span className="badge badge-danger">Edited after the week ended</span>
                  )}
                  <Link className="link" href={playerHref(win.user_id, win.player_name)}>
                    {win.user_id ? displayName({ username: win.username, name: win.user_name }, win.player_name) : win.player_name}
                  </Link>
                  <RunTime ms={win.time_ms} />
                  <Link className="btn btn-sm" href={`/runs/${win.run_id}`}>View run</Link>
                </>
              ) : (
                <span className="faint">No runs, no winner</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
