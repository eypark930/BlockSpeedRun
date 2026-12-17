import { UserPlus } from "lucide-react";

/** Shown on the profile of a player who brought runners to the site (see src/lib/referrals.ts). */
export function RecruiterBadge({ count }: { count: number }) {
  const meaning = `Brought ${count} ${count === 1 ? "runner" : "runners"} to BlockSpeedRun`;
  return (
    <span className="badge badge-recruiter" title={meaning}>
      <UserPlus aria-hidden size={12} /> Recruiter · {count}
      <span className="sr-only"> ({meaning})</span>
    </span>
  );
}
