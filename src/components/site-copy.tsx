import { Pencil } from "lucide-react";
import Link from "@/components/link";
import { saveSetting } from "@/app/actions";
import { getSetting } from "@/lib/queries";
import { getCurrentUser, requireAdmin } from "@/lib/session";
import { ActionForm } from "./action-form";

type Key = "rules";

/** Text older databases were seeded with before the rules were written into the page. */
const PLACEHOLDER = /^Rules go here\./;

/**
 * Admin-editable notes (e.g. under the rules), shown as plain text with line breaks kept.
 * Hidden when there is nothing to show; admins still get a button to write some.
 */
export async function SiteCopy({ settingKey, heading }: { settingKey: Key; heading: string }) {
  const [raw, me] = await Promise.all([getSetting(settingKey), getCurrentUser()]);
  const value = PLACEHOLDER.test(raw.trim()) ? "" : raw.trim();
  const isAdmin = me?.role === "admin";
  if (!value && !isAdmin) return null;
  return (
    <section className="stack" aria-labelledby={`${settingKey}-notes`}>
      <div className="row spread">
        <h2 id={`${settingKey}-notes`}>{heading}</h2>
        {isAdmin && (
          <Link className="btn btn-ghost" href={`/${settingKey}/edit`}>
            <Pencil aria-hidden size={15} /> {value ? "Edit" : "Add notes"}
          </Link>
        )}
      </div>
      {value ? <div className="prose panel">{linkify(value)}</div> : <p className="muted">No notes yet. Only admins see this.</p>}
    </section>
  );
}

export async function SiteCopyEditor({ settingKey }: { settingKey: Key }) {
  await requireAdmin();
  const raw = await getSetting(settingKey);
  const value = PLACEHOLDER.test(raw.trim()) ? "" : raw;
  return (
    <ActionForm action={saveSetting} submitLabel="Save">
      <input type="hidden" name="key" value={settingKey} />
      <label>
        Notes
        <textarea name="value" rows={16} defaultValue={value} />
        <small className="faint">
          Plain text, shown under the rules. Line breaks are kept and links become clickable. Leave it empty to hide the
          section.
        </small>
      </label>
    </ActionForm>
  );
}

function linkify(text: string) {
  return text.split(/(https?:\/\/[^\s)]+)/g).map((part, i) =>
    /^https?:\/\//.test(part) ? (
      <a key={i} href={part} target="_blank" rel="noreferrer">{part}</a>
    ) : (
      part
    ),
  );
}
