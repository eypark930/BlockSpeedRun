import Link from "@/components/link";
import type { SeedType } from "@/db/schema";

export function parseSeedType(value: string | string[] | undefined): SeedType {
  return value === "set" ? "set" : "random";
}

export function SeedTabs({
  basePath,
  current,
  hrefs = { random: basePath, set: `${basePath}?seed=set` },
  scroll,
}: {
  basePath: string;
  current: SeedType;
  /** Overrides the links when the page has other query params to keep. */
  hrefs?: Record<SeedType, string>;
  scroll?: boolean;
}) {
  return (
    <nav aria-label="Seed type" className="segmented">
      <Link href={hrefs.random} scroll={scroll} aria-current={current === "random" ? "true" : undefined}>Random Seed</Link>
      <Link href={hrefs.set} scroll={scroll} aria-current={current === "set" ? "true" : undefined}>Set Seed</Link>
    </nav>
  );
}
