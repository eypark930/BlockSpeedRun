import { OgTag } from "@/components/run-tags";
import { splitTime } from "@/lib/time";

/**
 * A run time in the tile style: whole seconds large, milliseconds small, and a gold WR tag when
 * the run holds the world record, or "Tied WR" when it matched the record later. `og` adds the
 * green tag of the first recorded run.
 */
export function RunTime({ ms, wr = false, og = false }: { ms: number; wr?: boolean | "tied"; og?: boolean }) {
  const { main, frac } = splitTime(ms);
  return (
    <span className="item-time-row">
      <span className="time">
        {main}
        <span className="time-ms">{frac}</span>
      </span>
      {wr && (
        <abbr className="wr-tag" title={wr === "tied" ? "Tied world record" : "World record"}>
          {wr === "tied" ? "Tied WR" : "WR"}
        </abbr>
      )}
      {og && <OgTag />}
    </span>
  );
}
