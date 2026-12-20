import { Trophy } from "lucide-react";
import { standingLabel, type Standing } from "@/lib/places";

/** A run's place as a badge: gold with a trophy for first place (shared or not), green below it. */
export function StandingBadge({ standing }: { standing: Standing }) {
  return standing.place === 1 ? (
    <span className="badge badge-gold"><Trophy aria-hidden size={12} /> {standingLabel(standing)}</span>
  ) : (
    <span className="badge badge-grass">{standingLabel(standing)}</span>
  );
}
