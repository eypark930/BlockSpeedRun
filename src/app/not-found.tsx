import Link from "next/link";

export default function NotFound() {
  return (
    <div className="stack">
      <h1>Not found</h1>
      <p>That page, block or run doesn’t exist.</p>
      <Link href="/">Back to all blocks</Link>
    </div>
  );
}
