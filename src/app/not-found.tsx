import Link from "@/components/link";

export default function NotFound() {
  return (
    <div className="stack" style={{ maxWidth: "32rem" }}>
      <h1>Nothing here</h1>
      <p className="muted">That page, leaderboard or run doesn’t exist, or it was removed.</p>
      <Link className="btn btn-primary" style={{ justifySelf: "start" }} href="/">Browse all leaderboards</Link>
    </div>
  );
}
