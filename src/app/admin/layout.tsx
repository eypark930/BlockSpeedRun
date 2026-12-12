import { Suspense } from "react";
import { requireAdmin } from "@/lib/session";
import { AdminTabList, AdminTabs } from "./admin-tabs";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="stack-lg">
      <h1>Manage</h1>
      <Suspense fallback={<AdminTabList />}>
        <AdminTabs />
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
