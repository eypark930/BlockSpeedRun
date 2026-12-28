import type { SeedType } from "@/db/schema";
import { versionProblem } from "@/lib/minecraft-version";

/*
 * The BlockSpeedRun Timer links to /submit with the details of the run that just ended, so the
 * player doesn't have to type them:
 *
 *   /submit?item=<site id>&seed=random&igt=83450&rta=84020&version=1.21.11&world=-123456789
 *
 * The mod sends both clocks and the site picks the one the rules ask for, so a change to the rules
 * doesn't need a new version of the mod. Nothing here is trusted more than what a player types:
 * the form is only filled in, and it's checked like any other when it's submitted.
 */

type SearchParams = Record<string, string | string[] | undefined>;

/** On these versions the timer's IGT starts late on a Random Seed (rules, "Timing"), so RTA counts. */
const RTA_FOR_RANDOM_SEED = ["1.16.1", "1.16.5"];

/** The longest time a link can fill in, 1000 hours. */
const MAX_MS = 3_600_000_000;

const PARAMS = ["item", "seed", "igt", "rta", "version", "world"];

function millis(value: SearchParams[string]) {
  if (typeof value !== "string" || !/^\d{1,10}$/.test(value)) return undefined;
  const ms = Number(value);
  return ms < MAX_MS ? ms : undefined;
}

/** What the link says about the run, for the submit form. Anything missing or malformed is left out. */
export function runFromLink(sp: SearchParams, seedType: SeedType) {
  const version = typeof sp.version === "string" && !versionProblem(sp.version) ? sp.version : undefined;
  const seed = typeof sp.world === "string" && /^-?\d{1,19}$/.test(sp.world) ? sp.world : undefined;
  const useRta = seedType === "random" && version !== undefined && RTA_FOR_RANDOM_SEED.includes(version);
  const timeMs = millis(useRta ? sp.rta : sp.igt);
  return {
    timeMs,
    minecraftVersion: version,
    seed,
    // The rules ask for the clock that was used.
    notes: timeMs === undefined ? undefined : `${useRta ? "RTA" : "IGT"} from the BlockSpeedRun Timer.`,
  };
}

/** The link to the submit page with the same run, to come back to after logging in. */
export function submitPath(sp: SearchParams) {
  const params = new URLSearchParams();
  for (const name of PARAMS) {
    const value = sp[name];
    if (typeof value === "string" && value) params.set(name, value);
  }
  return `/submit?${params}`;
}
