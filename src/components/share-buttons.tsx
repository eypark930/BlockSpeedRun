"use client";

import { Check, Copy, Share2 } from "lucide-react";
import { useState, useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** Copies a link to this site, or opens the device's share menu where there is one. */
export function ShareButtons({ path, text }: { path: string; text: string }) {
  const [copied, setCopied] = useState(false);
  // Shown for copying by hand when the browser won't let the page use the clipboard.
  const [manual, setManual] = useState<string | null>(null);
  const canShare = useSyncExternalStore(subscribe, () => typeof navigator.share === "function", () => false);
  const link = () => new URL(path, window.location.origin).href;

  async function copy() {
    try {
      await navigator.clipboard.writeText(link());
      setManual(null);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setManual(link());
    }
  }

  return (
    <div className="stack-sm">
      <div className="row wrap">
        <button type="button" className="btn-primary" onClick={copy}>
          {copied ? <Check aria-hidden size={16} /> : <Copy aria-hidden size={16} />} {copied ? "Copied" : "Copy link"}
        </button>
        {canShare && (
          // Closing the share menu without sharing rejects; that isn't an error.
          <button type="button" onClick={() => navigator.share({ text, url: link() }).catch(() => {})}>
            <Share2 aria-hidden size={16} /> Share
          </button>
        )}
        <span role="status" className="sr-only">{copied ? "Link copied" : ""}</span>
      </div>
      {manual && (
        <label>
          Copy this link
          <input readOnly value={manual} onFocus={(e) => e.currentTarget.select()} />
        </label>
      )}
    </div>
  );
}
