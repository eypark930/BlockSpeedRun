import type { Metadata } from "next";
import { Suspense } from "react";
import { SiteCopy } from "@/components/site-copy";

export const metadata: Metadata = { title: "Tips" };

export default function TipsPage() {
  return (
    <div className="stack">
      <h1>Tips</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <SiteCopy settingKey="tips" />
      </Suspense>
    </div>
  );
}
