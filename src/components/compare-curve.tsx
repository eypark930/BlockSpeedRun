import Link from "@/components/link";
import { formatTime } from "@/lib/time";

/*
 * A "how you compare" curve: for a challenge's day or week, or for all of an item's runs. It is
 * drawn from the real times of those runners (each player's best), smoothed into a bell, with
 * slower times on the left and faster on the right. The runners you beat are shaded, and the
 * headline gives their share. BellCurve, the chart itself, also draws profiles' player curves.
 */

export type CurvePeriod = "day" | "week" | "all";

/**
 * The period in the curve's sentences. `when` and `whose` start or end with a space, so the
 * all-time curve can leave them out: "No runs yet today." / "No runs yet."
 */
const WORDS: Record<CurvePeriod, { when: string; whose: string; runs: string }> = {
  day: { when: " today", whose: "today\u2019s ", runs: "Today\u2019s runs" },
  week: { when: " this week", whose: "this week\u2019s ", runs: "This week\u2019s runs" },
  all: { when: "", whose: "", runs: "All runs" },
};

export type CurveRunner = { runId: string; timeMs: number; name: string; you: boolean };

/** viewBox units. The SVG stretches to the box, so marks use non-scaling strokes. */
const W = 1000;
const H = 150;
const BASE = 132;
const TOP = 10;
const SAMPLES = 160;

/**
 * How a curve reads its values. Times: lower is better and log-scaled, since slow times spread
 * out. Profile scores: higher is better, on a plain scale. `minSpread` is the least smoothing, so a
 * few close values still make one smooth hill.
 */
export type CurveScale = { lowerIsBetter: boolean; log: boolean; minSpread: number };
const TIME_SCALE: CurveScale = { lowerIsBetter: true, log: true, minSpread: 0.18 };

/** A smoothed density of the values, laid out with worse on the left and better on the right. */
function density(values: number[], scale: CurveScale) {
  const tf = (v: number) => (scale.log ? Math.log(Math.max(v, 1)) : v);
  const xs = values.map(tf);
  const n = xs.length;
  const mean = xs.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / n);
  // Silverman's rule, with a floor.
  const h = Math.max(n > 1 ? 1.06 * sd * n ** -0.2 : 0, scale.minSpread);
  const lo = Math.min(...xs) - 3 * h;
  const hi = Math.max(...xs) + 3 * h;
  const ys = Array.from({ length: SAMPLES + 1 }, (_, i) => {
    const x = lo + ((hi - lo) * i) / SAMPLES;
    return xs.reduce((sum, xi) => sum + Math.exp(-0.5 * ((x - xi) / h) ** 2), 0);
  });
  const peak = Math.max(...ys);
  const side = (f: number) => (scale.lowerIsBetter ? 1 - f : f) * W;
  const toX = (v: number) => side((tf(v) - lo) / (hi - lo));
  const points = ys.map((y, i) => [side(i / SAMPLES), BASE - (y / peak) * (BASE - TOP)] as const);
  return { points: scale.lowerIsBetter ? points.reverse() : points, toX };
}

const fmt = (n: number) => n.toFixed(1);

/**
 * `id` keeps each curve's shading separate when a page has more than one. The runner marked `you`
 * is the signed-in viewer, unless `run` is set: then it's the run the page shows ("This run beats
 * N%", or "Your run" when it's the viewer's own).
 */
export function CompareCurve({
  id,
  runners,
  signedIn,
  period,
  run,
}: {
  id: string;
  runners: CurveRunner[];
  signedIn: boolean;
  period: CurvePeriod;
  run?: { yours: boolean };
}) {
  const { when, whose, runs } = WORDS[period];
  const tag = run ? "This run" : "You";
  const beats = run ? (run.yours ? "Your run beats" : "This run beats") : "You beat";
  const you = runners.find((r) => r.you) ?? null;
  const others = runners.filter((r) => !r.you);
  const sorted = runners.map((r) => r.timeMs).sort((a, b) => a - b);
  const median = sorted.length ? sorted[Math.floor((sorted.length - 1) / 2)] : 0;

  let headline: React.ReactNode;
  let beaten: number | null = null;
  if (runners.length === 0) {
    headline = <>No runs yet{when}. Be the first to set the curve.</>;
  } else if (you && others.length === 0) {
    headline = run ? <>No one else has a run here yet.</> : <>You&rsquo;re the only runner{when} so far.</>;
  } else if (you) {
    const slower = others.filter((r) => r.timeMs > you.timeMs).length;
    const ties = others.filter((r) => r.timeMs === you.timeMs).length;
    beaten = Math.floor(((slower + ties / 2) / others.length) * 100);
    headline = (
      <>
        {beats} <strong className="daily-percent-value">{beaten}%</strong> of {whose}runners
      </>
    );
  } else if (signedIn) {
    headline = <>Submit a run{when} to see how many runners you beat.</>;
  } else {
    headline = (
      <>
        <Link href="/login">Log in</Link> and submit a run{when} to see how many runners you beat.
      </>
    );
  }

  const summary =
    runners.length === 0
      ? null
      : `${runners.length} ${runners.length === 1 ? "runner" : "runners"}${when} · fastest ${formatTime(sorted[0])} · median ${formatTime(median)}`;

  return (
    <div className="daily-compare">
      <div className="stack-sm">
        <h3 className="daily-top-title">{run ? "How this run compares" : `How you compare${when}`}</h3>
        <p className="daily-percent">{headline}</p>
        {summary && <p className="faint daily-compare-summary">{summary}{you && <> · {tag.toLowerCase()} {formatTime(you.timeMs)}</>}</p>}
      </div>
      {runners.length > 0 && (
        <BellCurve
          id={id}
          scale={TIME_SCALE}
          tag={tag}
          label={
            you && beaten !== null
              ? `${runs} on a curve from slower to faster. ${beats} ${beaten}% of the other runners.`
              : `${runs} on a curve from slower to faster, ${runners.length} ${runners.length === 1 ? "runner" : "runners"}.`
          }
          marks={runners.map((r) => ({
            key: r.runId,
            value: r.timeMs,
            title: `${r.you ? tag : r.name} · ${formatTime(r.timeMs)}`,
            marked: r.you,
          }))}
        />
      )}
    </div>
  );
}

/** One mark on a curve: a runner's time or a player's score. `title` shows on hover. */
export type CurveMark = { key: string; value: number; title: string; marked: boolean };

/**
 * The bell itself: a smoothed density of the marks, a tick per mark, and, when one is `marked`,
 * a dashed line there tagged `tag`, with everything worse than it shaded.
 */
export function BellCurve({
  id,
  marks,
  scale,
  tag,
  label,
  worse = "Slower",
  better = "Faster",
}: {
  id: string;
  marks: CurveMark[];
  scale: CurveScale;
  tag: string;
  label: string;
  worse?: string;
  better?: string;
}) {
  const clipId = `compare-curve-beaten-${id}`;
  const { points, toX } = density(marks.map((m) => m.value), scale);
  const line = points.map(([x, y], i) => `${i ? "L" : "M"}${fmt(x)},${fmt(y)}`).join("");
  const area = `${line}L${W},${BASE}L0,${BASE}Z`;
  const marked = marks.find((m) => m.marked) ?? null;
  const youX = marked ? toX(marked.value) : null;
  return (
    <div className="compare-curve">
      {youX !== null && (
        <span className="compare-curve-you" style={{ left: `${Math.min(92, Math.max(8, youX / 10))}%` }}>
          {tag}
        </span>
      )}
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={label}>
        {youX !== null && (
          <defs>
            <clipPath id={clipId}>
              <rect x="0" y="0" width={fmt(youX)} height={H} />
            </clipPath>
          </defs>
        )}
        <path d={area} className="compare-curve-area" />
        {youX !== null && <path d={area} className="compare-curve-beaten" clipPath={`url(#${clipId})`} />}
        <path d={line} className="compare-curve-line" vectorEffect="non-scaling-stroke" />
        <line x1="0" x2={W} y1={BASE} y2={BASE} className="compare-curve-base" vectorEffect="non-scaling-stroke" />
        {marks.map((m) => {
          const x = fmt(toX(m.value));
          return (
            <g key={m.key} className={m.marked ? "compare-curve-tick is-you" : "compare-curve-tick"}>
              <title>{m.title}</title>
              <line x1={x} x2={x} y1={BASE + 4} y2={H} vectorEffect="non-scaling-stroke" />
              <line x1={x} x2={x} y1={BASE - 20} y2={H} className="compare-curve-hit" vectorEffect="non-scaling-stroke" />
            </g>
          );
        })}
        {youX !== null && (
          <line x1={fmt(youX)} x2={fmt(youX)} y1="0" y2={BASE} className="compare-curve-marker" vectorEffect="non-scaling-stroke" />
        )}
      </svg>
      <div className="compare-curve-axis" aria-hidden>
        <span>← {worse}</span>
        <span>{better} →</span>
      </div>
    </div>
  );
}
