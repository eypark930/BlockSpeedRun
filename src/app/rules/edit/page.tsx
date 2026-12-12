import type { Metadata } from "next";
import { Suspense } from "react";
import { SiteCopyEditor } from "@/components/site-copy";

export const metadata: Metadata = { title: "Edit Rules" };

export default function EditRulesPage() {
  return (
    <div className="stack">
      <h1>Edit Rules</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <SiteCopyEditor settingKey="rules" />
      </Suspense>
    </div>
  );
}
