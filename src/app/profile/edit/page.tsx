import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { updateProfile } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Edit profile" };

export default function EditProfilePage() {
  return (
    <div className="stack-lg" style={{ maxWidth: "32rem" }}>
      <Suspense fallback={<p className="muted">Loading…</p>}>
        <EditProfileForm />
      </Suspense>
    </div>
  );
}

async function EditProfileForm() {
  const me = await requireUser("/profile/edit");
  return (
    <>
      <div className="stack-sm">
        <Link className="breadcrumb" href={`/profile/${me.id}`}><ChevronLeft aria-hidden size={14} /> Back to profile</Link>
        <h1>Edit profile</h1>
      </div>
      <div className="panel">
        <ActionForm action={updateProfile} submitLabel="Save profile" successMessage="Profile saved.">
          <label>
            Username
            <input name="username" defaultValue={me.username ?? ""} pattern="[a-zA-Z0-9_\-]*" maxLength={32} />
            <small className="faint">Letters, numbers, underscores and hyphens. Shown on leaderboards.</small>
          </label>
          <label>Display name<input name="name" defaultValue={me.name} required maxLength={64} /></label>
          <label>Profile picture<input type="file" name="avatar" accept="image/png,image/jpeg,image/webp,image/gif" /></label>
        </ActionForm>
      </div>
    </>
  );
}
