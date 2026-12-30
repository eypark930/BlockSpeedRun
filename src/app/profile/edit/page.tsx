import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { Suspense } from "react";
import { updateProfile } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { db } from "@/db";
import { user } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { USERNAME_HINT } from "@/lib/username";
import { eq } from "drizzle-orm";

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
  const [{ bio }] = await db.select({ bio: user.bio }).from(user).where(eq(user.id, me.id));
  return (
    <>
      <div className="stack-sm">
        <Link className="breadcrumb" href={`/profile/${me.id}`}><ChevronLeft aria-hidden size={14} /> Back to profile</Link>
        <h1>Edit profile</h1>
        <p className="muted">Password and login options are in <Link className="link" href="/settings">account settings</Link>.</p>
      </div>
      <div className="panel">
        <ActionForm action={updateProfile} submitLabel="Save profile" successMessage="Profile saved.">
          <label>
            Username
            <input name="username" defaultValue={me.username ?? ""} pattern="[a-zA-Z0-9_\-]*" maxLength={32} />
            <small className="faint">Shown on leaderboards. {USERNAME_HINT}</small>
          </label>
          <label>Display name<input name="name" defaultValue={me.name} required maxLength={64} /></label>
          <label>
            Bio
            <textarea name="bio" rows={3} maxLength={300} defaultValue={bio ?? ""} placeholder="Tell others about yourself: your favorite items, your best category…" />
          </label>
          <label>Profile picture<input type="file" name="avatar" accept="image/png,image/jpeg,image/webp,image/gif" /><small className="faint">PNG, JPEG, WebP or GIF, up to 2 MB.</small></label>
          {me.image && (
            <label className="row"><input type="checkbox" name="removeAvatar" value="1" /> Remove my current picture</label>
          )}
        </ActionForm>
      </div>
    </>
  );
}
