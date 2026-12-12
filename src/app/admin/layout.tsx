import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/session";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="stack">
      <h1>Manage</h1>
      <nav aria-label="Admin">
        <ul className="row">
          <li><Link href="/admin">Runs</Link></li>
          <li><Link href="/admin/blocks">Blocks</Link></li>
          <li><Link href="/admin/categories">Categories</Link></li>
          <li><Link href="/rules/edit">Rules</Link></li>
          <li><Link href="/tips/edit">Tips</Link></li>
        </ul>
      </nav>
      <Suspense fallback={<p>Loading…</p>}>
        <AdminGate>{children}</AdminGate>
      </Suspense>
    </div>
  );
}

async function AdminGate({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return children;
}
