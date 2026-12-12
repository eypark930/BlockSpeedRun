import Link from "next/link";
import type { SeedType } from "@/db/schema";

export function parseSeedType(value: string | string[] | undefined): SeedType {
  return value === "set" ? "set" : "random";
}

export function SeedTabs({ basePath, current }: { basePath: string; current: SeedType }) {
  return (
    <nav aria-label="Seed type">
      <ul className="row">
        <li><Link href={basePath} aria-current={current === "random" ? "true" : undefined}>Random Seed</Link></li>
        <li><Link href={`${basePath}?seed=set`} aria-current={current === "set" ? "true" : undefined}>Set Seed</Link></li>
      </ul>
    </nav>
  );
}
