/** 1315 -> "1.315", 83456 -> "1:23.456", 3723004 -> "1:02:03.004" (matches the old site). */
export function formatTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const millis = String(ms % 1000).padStart(3, "0");
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${millis}`;
  if (m > 0) return `${m}:${String(s).padStart(2, "0")}.${millis}`;
  return `${s}.${millis}`;
}

export function toMs(parts: { hours?: number; minutes?: number; seconds?: number; milliseconds?: number }) {
  const { hours = 0, minutes = 0, seconds = 0, milliseconds = 0 } = parts;
  return ((hours * 60 + minutes) * 60 + seconds) * 1000 + milliseconds;
}

export function formatDate(d: Date) {
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
