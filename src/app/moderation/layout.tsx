import { Suspense } from "react";
import { SectionTabList, SectionTabs } from "@/components/section-tabs";
import { requireModerator } from "@/lib/session";

const TABS = [
  { href: "/moderation", label: "Reported runs" },
  { href: "/moderation/members", label: "Members" },
];

export default function ModerationLayout({ children }: LayoutProps<"/moderation">) {
  return (
    <div className="stack-lg">
      <h1>Moderate</h1>
      <Suspense fallback={<SectionTabList label="Moderation" tabs={TABS} />}>
        <SectionTabs label="Moderation" tabs={TABS} />
      </Suspense>
      <Suspense fallback={<p className="muted">Loading…</p>}>
        <ModeratorGate>{children}</ModeratorGate>
      </Suspense>
    </div>
  );
}

async function ModeratorGate({ children }: { children: React.ReactNode }) {
  await requireModerator();
  return children;
}
