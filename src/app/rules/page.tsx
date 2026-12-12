import type { Metadata } from "next";
import { Suspense } from "react";
import { SiteCopy } from "@/components/site-copy";

export const metadata: Metadata = { title: "Rules" };

export default function RulesPage() {
  return (
    <div className="stack-lg">
      <h1>Rules</h1>
      <Suspense fallback={<p className="muted">Loading…</p>}>
        <SiteCopy settingKey="rules" />
      </Suspense>
    </div>
  );
}
