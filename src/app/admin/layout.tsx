import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/session";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="stack-lg">
      <h1>Manage</h1>
      <nav aria-label="Admin">
        <ul className="tabs">
          <li><Link className="tab" href="/admin">Runs</Link></li>
          <li><Link className="tab" href="/admin/blocks">Items</Link></li>
          <li><Link className="tab" href="/admin/categories">Categories</Link></li>
          <li><Link className="tab" href="/rules/edit">Rules</Link></li>
          <li><Link className="tab" href="/tips/edit">Tips</Link></li>
        </ul>
      </nav>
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
