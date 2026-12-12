import { Pencil } from "lucide-react";
import Link from "next/link";
import { saveSetting } from "@/app/actions";
import { getSetting } from "@/lib/queries";
import { getCurrentUser, requireAdmin } from "@/lib/session";
import { ActionForm } from "./action-form";

type Key = "rules" | "tips";

/** Admin-editable page copy (rules, tips), shown as plain text with line breaks kept. */
export async function SiteCopy({ settingKey }: { settingKey: Key }) {
  const [value, me] = await Promise.all([getSetting(settingKey), getCurrentUser()]);
  return (
    <>
      {me?.role === "admin" && (
        <Link className="btn btn-ghost" style={{ justifySelf: "start" }} href={`/${settingKey}/edit`}>
          <Pencil aria-hidden size={15} /> Edit
        </Link>
      )}
      {value ? <div className="prose panel">{linkify(value)}</div> : <p className="muted">Nothing here yet.</p>}
    </>
  );
}

export async function SiteCopyEditor({ settingKey }: { settingKey: Key }) {
  await requireAdmin();
  const value = await getSetting(settingKey);
  return (
    <ActionForm action={saveSetting} submitLabel="Save">
      <input type="hidden" name="key" value={settingKey} />
      <label>
        Content
        <textarea name="value" rows={24} defaultValue={value} />
        <small className="faint">Plain text. Line breaks are kept and links become clickable.</small>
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
