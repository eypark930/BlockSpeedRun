/*
 * Which Minecraft versions runs may be played on (rules, section 5): official Java Edition
 * releases from 1.0 on. Beta, Alpha, snapshots, pre-releases, release candidates, April Fools'
 * updates and combat tests are out, because they aren't stable.
 */

/** Old versions that were released under a release number but count as pre-releases. */
export const PRE_RELEASE_VERSIONS = ["1.2", "1.3", "1.4", "1.4.1", "1.4.3", "1.5", "1.6", "1.6.3", "1.7", "1.7.1", "1.7.3"];

/** April Fools' updates whose names look like an ordinary release number. */
const APRIL_FOOLS_RELEASES = ["2.0"];

const RELEASE = /^(\d+)\.(\d+)(?:\.(\d+))?$/;

/**
 * Says why a version can't be used for a run, or returns null when it's an allowed official
 * release. Expects the version as typed, trimmed, without a leading "v".
 */
export function versionProblem(version: string): string | null {
  const v = version.trim().toLowerCase();
  const release = RELEASE.exec(v);
  if (release) {
    if (Number(release[1]) < 1) return "Runs must be on Minecraft 1.0 or later.";
    if (APRIL_FOOLS_RELEASES.includes(v)) return `${version} is an April Fools' update, which isn't allowed. Use an official release.`;
    if (PRE_RELEASE_VERSIONS.includes(v)) {
      return `${version} counts as a pre-release, which isn't allowed. Use an official release, such as ${nextAllowed(v)}.`;
    }
    return null;
  }
  if (/^(b|beta)\s*\d/.test(v)) return "Beta releases aren't allowed. Use an official release, 1.0 or later.";
  if (/^(a|alpha|c|classic|inf|indev|rd)[\s\-]*\d/.test(v)) return "Alpha releases aren't allowed. Use an official release, 1.0 or later.";
  if (/combat/.test(v)) return "Combat tests aren't allowed. Use an official release.";
  if (/\d\dw\d\d|snapshot/.test(v)) return "Snapshots aren't allowed. Use an official release.";
  if (/pre/.test(v)) return "Pre-releases aren't allowed. Use an official release.";
  if (/rc\s*\d|release candidate/.test(v)) return "Release candidates aren't allowed. Use an official release.";
  return "Enter an official release, like 1.16.1 or 1.21.11. Snapshots, pre-releases and other test versions aren't allowed.";
}

/** The first allowed release after one of the pre-release versions. */
function nextAllowed(v: string) {
  const next: Record<string, string> = {
    "1.2": "1.2.1",
    "1.3": "1.3.1",
    "1.4": "1.4.2",
    "1.4.1": "1.4.2",
    "1.4.3": "1.4.4",
    "1.5": "1.5.1",
    "1.6": "1.6.1",
    "1.6.3": "1.6.4",
    "1.7": "1.7.2",
    "1.7.1": "1.7.2",
    "1.7.3": "1.7.4",
  };
  return next[v] ?? "a later version";
}
