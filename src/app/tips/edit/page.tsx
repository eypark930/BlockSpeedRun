import type { Metadata } from "next";
import { Suspense } from "react";
import { SiteCopyEditor } from "@/components/site-copy";

export const metadata: Metadata = { title: "Edit Tips" };

export default function EditTipsPage() {
  return (
    <div className="stack">
      <h1>Edit Tips</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <SiteCopyEditor settingKey="tips" />
      </Suspense>
    </div>
  );
}
