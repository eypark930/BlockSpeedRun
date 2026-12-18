-- One run per player on each leaderboard. Where a player already has several verified runs on the
-- same item and seed type, their fastest stays (the earliest submitted wins a tie) and the slower
-- ones become "obsolete": off the leaderboards but kept on their profile. Same rule as
-- settleObsoleteRuns in src/lib/obsolete-runs.ts, which keeps it true from now on.
WITH ranked AS (
  SELECT r.id, row_number() OVER (
    PARTITION BY r.block_id, r.seed_type, coalesce(r.user_id, 'name:' || lower(r.player_name))
    ORDER BY r.time_ms, r.created_at, r.id
  ) AS pos
  FROM `run` r
  WHERE r.status = 'verified'
)
UPDATE `run` SET `status` = 'obsolete'
WHERE `id` IN (SELECT id FROM ranked WHERE pos > 1);
