import Link from "@/components/link";
import { BlockImage } from "@/components/block-image";
import { RunTime } from "@/components/run-time";

/** An item in the browse grid: its icon, its world record (or an open record), and how many runs it has. */
export function ItemTile({
  item,
  href,
}: {
  item: { id: string; name: string; imageUrl: string | null; bestMs: number | null; category: string | null; runCount: number };
  href: string;
}) {
  const hasWr = item.bestMs != null;
  return (
    <li className={`item-tile ${hasWr ? "has-wr" : "is-open"}`}>
      <BlockImage src={item.imageUrl} name={item.name} size="md" />
      <div className="item-body">
        <h2><Link href={href}>{item.name}</Link></h2>
        {hasWr ? (
          <RunTime ms={item.bestMs!} wr />
        ) : (
          <div className="item-time-row">
            <span className="open-wr">OPEN WR &rarr;</span>
          </div>
        )}
        <span className="item-meta">
          {item.category || "Uncategorized"} · {item.runCount} {item.runCount === 1 ? "submission" : "submissions"}
        </span>
      </div>
    </li>
  );
}
