import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { updateRun } from "@/app/actions";
import { BlockImage } from "@/components/block-image";
import { RunForm } from "@/components/run-form";
import { getRun } from "@/lib/queries";
import { canEditRun, requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Edit run" };

export default function EditRunPage(props: PageProps<"/runs/[id]/edit">) {
  return (
    <div className="stack-lg" style={{ maxWidth: "44rem" }}>
      <Suspense fallback={<p className="muted">Loading run…</p>}>
        <EditRun {...props} />
      </Suspense>
    </div>
  );
}

async function EditRun({ params }: PageProps<"/runs/[id]/edit">) {
  const { id } = await params;
  const me = await requireUser(`/runs/${id}/edit`);
  const row = await getRun(id);
  if (!row || !canEditRun(me, row.run)) notFound();
  const { run, block } = row;
  const isOwner = run.userId === me.id;

  return (
    <>
      <div className="stack-sm">
        <Link className="breadcrumb" href={`/runs/${run.id}`}><ChevronLeft aria-hidden size={14} /> Back to run</Link>
        <div className="row">
          <BlockImage src={block.imageUrl} name={block.name} size="md" />
          <h1>Edit {isOwner ? "your" : "this"} {block.name} run</h1>
        </div>
        {!isOwner && (
          <p className="notice">
            You&rsquo;re editing another player&rsquo;s run as {me.role === "admin" ? "an admin" : "a moderator. It stays hidden until an admin puts it back"}.
          </p>
        )}
      </div>
      <div className="panel">
        <RunForm action={updateRun} run={run} goal={block} submitLabel="Save changes" />
      </div>
    </>
  );
}
