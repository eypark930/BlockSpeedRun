"use client";

import { Info, X } from "lucide-react";
import { useSyncExternalStore } from "react";

const STORAGE_KEY = "notice:site-migration:dismissed";
const discordUrl = process.env.NEXT_PUBLIC_DISCORD_INVITE_URL;

/** Set on dismiss, so the notice stays closed even where storage is blocked. */
let hiddenThisVisit = false;
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}
function isDismissed() {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}
function dismiss() {
  try {
    localStorage.setItem(STORAGE_KEY, "1");
  } catch {
    // Storage blocked: the notice still closes for this visit.
  }
  hiddenThisVisit = true;
  listeners.forEach((l) => l());
}

/**
 * Tells players about the move to the new site: accounts didn't come across, records did.
 * It floats over the home banner like a notification and stays closed once dismissed.
 * The server renders nothing, so a dismissed notice never flashes on load.
 */
export function MigrationNotice() {
  const hidden = useSyncExternalStore(subscribe, () => hiddenThisVisit || isDismissed(), () => true);
  if (hidden) return null;

  return (
    <aside className="site-notice" role="status" aria-labelledby="site-notice-title">
      <Info className="site-notice-icon" size={20} aria-hidden />
      <div className="site-notice-body">
        <h2 id="site-notice-title">We&rsquo;ve moved to a new site</h2>
        <p>
          Accounts couldn&rsquo;t be migrated, so you&rsquo;ll need to sign up again. All records are still in place.
          To have your old runs moved to your new account, send a migration request in the{" "}
          {discordUrl ? <a className="link" href={discordUrl} target="_blank" rel="noreferrer">Discord</a> : "Discord"}.
        </p>
      </div>
      <button type="button" className="btn-ghost icon-btn site-notice-close" onClick={dismiss} aria-label="Dismiss notice">
        <X size={18} aria-hidden />
      </button>
    </aside>
  );
}
