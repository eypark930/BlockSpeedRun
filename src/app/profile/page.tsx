import { redirect } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/lib/session";

/** /profile sends you to your own profile (or to login). */
export default function MyProfilePage() {
  return (
    <Suspense fallback={<p>Loading…</p>}>
      <RedirectToMe />
    </Suspense>
  );
}

async function RedirectToMe(): Promise<never> {
  const me = await requireUser("/profile");
  redirect(`/profile/${me.id}`);
}
