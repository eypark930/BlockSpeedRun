import type { Metadata } from "next";
import { Suspense } from "react";
import { SiteCopyEditor } from "@/components/site-copy";

export const metadata: Metadata = { title: "Edit Rules" };

export default function EditRulesPage() {
  return (
    <div className="stack-lg">
      <h1>Edit Rules</h1>
      <Suspense fallback={<p className="muted">Loading…</p>}>
        <SiteCopyEditor settingKey="rules" />
      </Suspense>
    </div>
  );
}
