/**
 * One run per player on each leaderboard. Where a player has several live runs on the same item and
 * seed type, only their fastest stays verified (the earliest submitted wins a tie). The slower ones
 * become "obsolete": off the leaderboards but kept on the player's profile. They aren't deleted,
 * because the faster run may still be reported or rejected, and then the next best comes back.
 *
 * Call settleObsoleteRuns after anything that changes which run is a player's best: a submission,
 * an edit, a report, a review, a deletion, an import, or runs moving to another account. Has no `server-only`
 * import so scripts can load it too. Migration 0007 applied the same rule to the runs already there.
 */
import { sql } from "drizzle-orm";
import { db } from "../db";
import { run } from "../db/schema";

/**
 * Marks each player's slower runs obsolete and their fastest verified, on one item's boards (both
 * seed types) or, with no item, on every board. A player is their account, or for runs with no
 * account, their run name ignoring case, as everywhere else on the site. Flagged and rejected runs
 * are left alone and don't count as anyone's best.
 */
export async function settleObsoleteRuns(blockId?: string) {
  const onItem = blockId ? sql`and r.block_id = ${blockId}` : sql``;
  await db.run(sql`
    with ranked as (
      select r.id, r.status, row_number() over (
        partition by r.block_id, r.seed_type, coalesce(r.user_id, 'name:' || lower(r.player_name))
        order by r.time_ms, r.created_at, r.id
      ) as pos
      from ${run} r
      where r.status in ('verified', 'obsolete') ${onItem}
    )
    update ${run}
    set status = case when status = 'verified' then 'obsolete' else 'verified' end
    where id in (
      select id from ranked
      where (pos = 1 and status = 'obsolete') or (pos > 1 and status = 'verified')
    )`);
}
