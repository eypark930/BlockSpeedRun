import type { ReactNode } from "react";

/** A small tag with a popup that explains it on hover, or when the link around it has keyboard focus. */
function TipTag({ className, tip, children }: { className: string; tip: string; children: ReactNode }) {
  return (
    <span className={`tip-tag ${className}`}>
      {children}
      <span className="sr-only"> ({tip})</span>
      <span className="tip" aria-hidden>{tip}</span>
    </span>
  );
}

/** Marks the first run ever recorded on an item and seed type, whether or not it's still the record. */
export function OgTag() {
  return <TipTag className="og-tag" tip="This was the first recorded run!">OG</TipTag>;
}

/** How many WR and OG badges a player has, on their profile. A badge they have none of is left out. */
export function BadgeCounts({ records, firsts }: { records: number; firsts: number }) {
  return (
    <>
      {records > 0 && (
        <TipTag className="wr-tag tag-count" tip={`Holds ${records} world ${records === 1 ? "record" : "records"}`}>
          WR × {records}
        </TipTag>
      )}
      {firsts > 0 && (
        <TipTag className="og-tag tag-count" tip={`Set ${firsts} first recorded ${firsts === 1 ? "run" : "runs"}`}>
          OG × {firsts}
        </TipTag>
      )}
    </>
  );
}
