import { Suspense } from "react";
import { SectionTabList, SectionTabs } from "@/components/section-tabs";
import { requireAdmin } from "@/lib/session";

const TABS = [
  { href: "/admin", label: "Runs" },
  { href: "/admin/users", label: "Players" },
  { href: "/admin/transfer", label: "Transfer" },
  { href: "/admin/blocks", label: "Items" },
  { href: "/admin/categories", label: "Categories" },
  { href: "/admin/daily", label: "Daily" },
  { href: "/admin/weekly", label: "Weekly" },
  { href: "/rules/edit", label: "Rules" },
];

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="stack-lg">
      <h1>Manage</h1>
      <Suspense fallback={<SectionTabList label="Admin" tabs={TABS} />}>
        <SectionTabs label="Admin" tabs={TABS} />
      </Suspense>
      <Suspense fallback={<p className="muted">Loading…</p>}>
        <AdminGate>{children}</AdminGate>
      </Suspense>
    </div>
  );
}

async function AdminGate({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return children;
}
