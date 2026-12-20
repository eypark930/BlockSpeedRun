/**
 * Places for a list of times sorted fastest first. Equal times share a place and the ones after
 * them are skipped, e.g. 1, 1, 3.
 */
export function sharedPlaces(times: number[]): number[] {
  return times.map((t) => times.indexOf(t) + 1);
}

/** A run's place on its board. `tiedRecord` marks a run that matched the world record after someone else set it. */
export type Standing = { place: number; tiedRecord: boolean };

/** "World record", "Tied world record" or "Rank #4". */
export function standingLabel({ place, tiedRecord }: Standing) {
  if (place > 1) return `Rank #${place}`;
  return tiedRecord ? "Tied world record" : "World record";
}
