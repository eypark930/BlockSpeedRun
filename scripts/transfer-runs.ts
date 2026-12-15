/**
 * Attaches one old-site player's runs to their account on this site. Imported runs only carry a
 * player name (see import:runs), so each player is matched to an account by hand, one at a time.
 * Admins can do the same from Manage → Transfer on the site; this is the command-line version.
 *
 *   npm run transfer:runs -- "<player name>" <account>            preview: changes nothing
 *   npm run transfer:runs -- "<player name>" <account> --apply    attach the runs
 *
 * <account> is the account's email, username or id. The player name is matched ignoring case, and
 * only runs with no account yet are touched: a run already on an account is never moved. The runs
 * then show the account's name (username, else name), the way editing a profile renames them.
 *
 * Which database it changes comes from DATABASE_URL / DATABASE_AUTH_TOKEN in the shell, never from
 * .env, so a local `.env` can't point it at production (or the other way round) by accident. With
 * neither set it uses the local file data/local.db. The database is printed before anything runs,
 * and without --apply nothing is written, so preview first, check the list, then apply.
 *
 * Unlike the Transfer page, this can't refresh the site's page cache: after applying against
 * production, pages for the player can look unchanged until they refresh, so prefer the page there.
 */
import { accountLabel, applyTransfer, findAccount, previewTransfer } from "../src/lib/transfer-runs";
import { formatDate, formatTime } from "../src/lib/time";

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const [playerName, accountRef] = args.filter((a) => a !== "--apply");
if (!playerName?.trim() || !accountRef?.trim() || args.some((a) => a.startsWith("--") && a !== "--apply")) {
  console.error('Usage: npm run transfer:runs -- "<player name>" <email|username|id> [--apply]');
  process.exit(1);
}

/** The target database without its credentials. */
function target() {
  const url = process.env.DATABASE_URL ?? "file:./data/local.db";
  try {
    const u = new URL(url);
    return u.protocol === "file:" ? url : `${u.protocol}//${u.host}`;
  } catch {
    return url.replace(/\/\/.*@/, "//");
  }
}

async function main() {
  console.log(`Database: ${target()}`);

  const found = await findAccount(accountRef);
  if ("error" in found) throw new Error(found.error);
  const { account } = found;
  const shownName = accountLabel(account);
  console.log(`Account:  ${shownName} <${account.email}> (${account.id})`);

  const { runs, owners } = await previewTransfer(playerName);
  const ownedCount = owners.reduce((n, o) => n + Number(o.runs), 0);
  const ownedNote = owners.map((o) => `${accountLabel(o)} (${o.runs}${o.id === account.id ? ", this account" : ""})`).join(", ");

  if (runs.length === 0) {
    console.log(`No runs by "${playerName}" without an account.`);
    if (ownedCount) console.log(`(${ownedCount} runs under that name already belong to an account: ${ownedNote}; they are left alone.)`);
    return;
  }

  const spellings = [...new Set(runs.map((r) => r.playerName))];
  console.log(`\n${runs.length} runs as ${spellings.map((s) => `"${s}"`).join(", ")}:`);
  for (const r of runs) console.log(`  ${r.item.padEnd(28)} ${formatTime(r.timeMs).padStart(10)}   ${formatDate(r.createdAt)}`);
  if (ownedCount) console.log(`\n${ownedCount} more runs under that name already belong to an account and stay as they are: ${ownedNote}.`);

  if (!apply) {
    console.log(`\nPreview only. Nothing changed. Re-run with --apply to attach these ${runs.length} runs to ${shownName}.`);
    return;
  }

  console.log(`\nAttached ${await applyTransfer(playerName, account)} runs to ${shownName}.`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
