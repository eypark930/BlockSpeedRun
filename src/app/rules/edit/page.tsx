import type { Metadata } from "next";
import Link from "@/components/link";
import { Suspense } from "react";
import { SiteCopyEditor } from "@/components/site-copy";

export const metadata: Metadata = { title: "Edit rule notes" };

export default function EditRulesPage() {
  return (
    <div className="stack-lg">
      <h1>Edit rule notes</h1>
      <p className="muted">These notes appear under the rules on the <Link className="link" href="/rules">Rules page</Link>. Use them for announcements or rule changes that aren&rsquo;t in the main rules yet.</p>
      <Suspense fallback={<p className="muted">Loading…</p>}>
        <SiteCopyEditor settingKey="rules" />
      </Suspense>
    </div>
  );
}
