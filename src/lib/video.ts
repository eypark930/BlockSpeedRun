export type VideoEmbed = { kind: "iframe" | "file"; src: string; site: string };

/**
 * How to show a run's video on the page: an embeddable player for YouTube, Twitch and Streamable,
 * a <video> element for direct video files, or null for anything else (shown as a plain link).
 * Twitch needs the domain the player is shown on (`parent`), so pass the site's host name.
 */
export function videoEmbed(url: string, host = "localhost"): VideoEmbed | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const site = u.hostname.replace(/^(www|m)\./, "");
  const parent = host.split(":")[0];

  if (site === "youtu.be" || site === "youtube.com" || site === "music.youtube.com") {
    const id =
      site === "youtu.be"
        ? u.pathname.slice(1)
        : (u.searchParams.get("v") ?? u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1] ?? null);
    if (!id) return null;
    // ?t= is seconds ("90", "90s") or "1m30s" / "1h2m3s".
    const t = (u.searchParams.get("t") ?? u.searchParams.get("start") ?? "").match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/);
    const start = t ? Number(t[1] ?? 0) * 3600 + Number(t[2] ?? 0) * 60 + Number(t[3] ?? 0) : 0;
    const query = start > 0 ? `?start=${start}` : "";
    return { kind: "iframe", src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}${query}`, site: "YouTube" };
  }

  if (site === "twitch.tv" || site === "clips.twitch.tv") {
    const video = u.pathname.match(/^\/videos\/(\d+)/)?.[1];
    if (video) return { kind: "iframe", src: `https://player.twitch.tv/?video=${video}&parent=${parent}&autoplay=false`, site: "Twitch" };
    const clip = site === "clips.twitch.tv" ? u.pathname.slice(1).split("/")[0] : u.pathname.match(/^\/[^/]+\/clip\/([^/?]+)/)?.[1];
    if (clip) return { kind: "iframe", src: `https://clips.twitch.tv/embed?clip=${encodeURIComponent(clip)}&parent=${parent}&autoplay=false`, site: "Twitch" };
    return null;
  }

  if (site === "streamable.com") {
    const id = u.pathname.match(/^\/(?:e\/)?([a-z0-9]+)/i)?.[1];
    return id ? { kind: "iframe", src: `https://streamable.com/e/${id}`, site: "Streamable" } : null;
  }

  if (/\.(mp4|webm|mov)$/i.test(u.pathname) && (u.protocol === "https:" || u.protocol === "http:")) {
    return { kind: "file", src: u.toString(), site: u.hostname };
  }
  return null;
}

export function isHttpUrl(value: string) {
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}
