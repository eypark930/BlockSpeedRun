import type { Metadata } from "next";
import Link from "@/components/link";
import { Suspense } from "react";
import { clearDailyChallenge, saveDailyChallenge } from "@/app/actions";
import { ActionForm, ConfirmButton } from "@/components/action-form";
import { BlockImage } from "@/components/block-image";
import { DATE_PATTERN, formatDay, getSchedule, randomItemFor, utcDate } from "@/lib/daily-challenge";
import { getAllBlockIdsAndNames } from "@/lib/queries";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Manage daily challenge" };

/** How many upcoming days the overview shows, starting today. */
const UPCOMING_DAYS = 14;

export default function AdminDailyPage({ searchParams }: PageProps<"/admin/daily">) {
  return (
    <Suspense fallback={<p className="muted">Loading the schedule…</p>}>
      <DailyManager searchParams={searchParams} />
    </Suspense>
  );
}

const seedLabel = (s: string) => (s === "set" ? "Set Seed" : "Random Seed");

function dayLabel(date: string, today: string, tomorrow: string) {
  if (date === today) return `Today · ${formatDay(date)}`;
  if (date === tomorrow) return `Tomorrow · ${formatDay(date)}`;
  return formatDay(date);
}

async function DailyManager({ searchParams }: Pick<PageProps<"/admin/daily">, "searchParams">) {
  await requireAdmin();
  const sp = await searchParams;
  const today = utcDate();
  const tomorrow = utcDate(1);
  const [schedule, items] = await Promise.all([getSchedule(today), getAllBlockIdsAndNames()]);
  const planned = new Map(schedule.map((d) => [d.date, d]));

  const days = Array.from({ length: UPCOMING_DAYS }, (_, i) => utcDate(i));
  const randomPicks = await Promise.all(days.map((d) => (planned.get(d)?.item?.id ? null : randomItemFor(d))));
  const later = schedule.filter((d) => d.date > days[days.length - 1]);

  // The form edits ?date= when given, otherwise the first day from tomorrow on that isn't planned yet.
  const requested = typeof sp.date === "string" && DATE_PATTERN.test(sp.date) && sp.date >= today ? sp.date : null;
  const formDate = requested ?? days.slice(1).find((d) => !planned.has(d)) ?? tomorrow;
  const editing = planned.get(formDate);

  return (
    <div className="stack">
      <section className="stack panel" id="plan" aria-labelledby="plan-heading">
        <h2 id="plan-heading">{editing ? `Change ${formatDay(formDate)}` : "Plan a day"}</h2>
        <p className="faint">
          Days run on UTC: a new challenge starts at 00:00 UTC. Pick any item or
          advancement, or leave it empty to give that day a random item. Random days never pick an advancement.
        </p>
        <ActionForm key={formDate} action={saveDailyChallenge} submitLabel="Save" successMessage="Saved." className="row wrap daily-form">
          <label>
            Day
            <input type="date" name="date" required min={today} max={utcDate(366)} defaultValue={formDate} />
          </label>
          <label className="grow">
            Item or advancement
            <input
              name="item"
              list="daily-items"
              placeholder="Random item"
              autoComplete="off"
              defaultValue={editing?.item?.name ?? ""}
            />
          </label>
          <label>
            Seed type
            <select name="seedType" defaultValue={editing?.seedType ?? "random"}>
              <option value="random">Random Seed</option>
              <option value="set">Set Seed</option>
            </select>
          </label>
        </ActionForm>
        <datalist id="daily-items">
          {items.map((b) => (
            <option key={b.id} value={b.name} />
          ))}
        </datalist>
      </section>

      <section className="stack" aria-labelledby="upcoming-heading">
        <h2 id="upcoming-heading">Next {UPCOMING_DAYS} days</h2>
        <ul className="rows">
          {days.map((date, i) => {
            const day = planned.get(date);
            const item = day?.item?.id ? day.item : randomPicks[i];
            const isPlanned = Boolean(day?.item?.id);
            return (
              <li key={date} className="row wrap panel daily-day">
                {item ? <BlockImage src={item.imageUrl} name={item.name} size="sm" /> : <span className="slot slot-sm slot-empty" />}
                <div className="stack-sm grow">
                  <span className="faint">{dayLabel(date, today, tomorrow)}</span>
                  <span>
                    <strong>{item?.name ?? "No items yet"}</strong>
                    <span className="muted"> · {seedLabel(day?.seedType ?? "random")}</span>
                  </span>
                </div>
                <span className={isPlanned ? "badge badge-grass" : "badge"}>{isPlanned ? "Planned" : "Random"}</span>
                <Link className="btn btn-sm" href={`/admin/daily?date=${date}#plan`}>{isPlanned ? "Change" : "Pick"}</Link>
                {day && (
                  <form action={clearDailyChallenge.bind(null, date)}>
                    <ConfirmButton label="Make random" confirm={`Go back to a random item on ${formatDay(date)}?`} />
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
            {later.map((day) => (
              <li key={day.date} className="row wrap panel daily-day">
                {day.item?.id ? <BlockImage src={day.item.imageUrl} name={day.item.name} size="sm" /> : <span className="slot slot-sm slot-empty" />}
                <div className="stack-sm grow">
                  <span className="faint">{formatDay(day.date)}, {day.date.slice(0, 4)}</span>
                  <span>
                    <strong>{day.item?.name ?? "Random item"}</strong>
                    <span className="muted"> · {seedLabel(day.seedType)}</span>
                  </span>
                </div>
                <Link className="btn btn-sm" href={`/admin/daily?date=${day.date}#plan`}>Change</Link>
                <form action={clearDailyChallenge.bind(null, day.date)}>
                  <ConfirmButton label="Remove" confirm={`Remove the plan for ${formatDay(day.date)}?`} />
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
