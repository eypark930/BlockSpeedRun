import type { Metadata } from "next";
import Link from "@/components/link";
import { Suspense } from "react";
import { deleteBlock, saveBlock } from "@/app/actions";
import { ActionForm, ConfirmButton } from "@/components/action-form";
import { BlockImage } from "@/components/block-image";
import { getBlock, listBlocks, listCategories } from "@/lib/queries";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Manage blocks" };

export default function AdminBlocksPage({ searchParams }: PageProps<"/admin/blocks">) {
  return (
    <Suspense fallback={<p className="muted">Loading items and advancements…</p>}>
      <BlockManager searchParams={searchParams} />
    </Suspense>
  );
}

async function BlockManager({ searchParams }: Pick<PageProps<"/admin/blocks">, "searchParams">) {
  await requireAdmin();
  const sp = await searchParams;
  const editId = typeof sp.edit === "string" ? sp.edit : undefined;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const [editing, categories, blocks] = await Promise.all([
    editId ? getBlock(editId) : null,
    listCategories(),
    listBlocks({ q: q || undefined }),
  ]);

  return (
    <div className="stack">
      <section className="stack panel" aria-labelledby="block-form-heading">
        <h2 id="block-form-heading">{editing ? `Edit ${editing.name}` : "Add an item"}</h2>
        {editing && <Link className="link" href="/admin/blocks">Cancel editing</Link>}
        <ActionForm
          key={editing?.id ?? "new"}
          action={saveBlock}
          submitLabel={editing ? "Save" : "Add item"}
          successMessage="Saved."
          resetOnSuccess={!editing}
        >
          {editing && <input type="hidden" name="id" value={editing.id} />}
          <label>Name<input name="name" required defaultValue={editing?.name} placeholder="Diamond Block" /><small className="faint">{editing?.advancementId ? `Advancement ${editing.advancementId}. The timer mod finds it by this id, so renaming it is safe.` : "Use the in-game name and its icon is added automatically."}</small></label>
          <label>
            Category
            <select name="category" defaultValue={editing?.category ?? ""}>
              <option value="">None</option>
              {categories.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
            </select>
          </label>
          <label>Description<textarea name="description" rows={2} defaultValue={editing?.description ?? ""} /></label>
          <label>Image URL<input name="imageUrl" type="url" defaultValue={editing?.imageUrl ?? ""} /><small className="faint">Only needed for items with no in-game icon.</small></label>
          <label>Or upload an image<input type="file" name="image" accept="image/png,image/jpeg,image/webp,image/gif" /></label>
        </ActionForm>
      </section>

      <section className="stack" aria-labelledby="block-list-heading">
        <h2 id="block-list-heading">All items and advancements <span className="faint">{blocks.length}</span></h2>
        <form role="search" className="search" action="/admin/blocks">
          <input type="search" name="q" defaultValue={q} placeholder="Search items and advancements" aria-label="Search items and advancements" style={{ paddingLeft: "0.75rem" }} />
          <button type="submit" className="btn-primary">Search</button>
        </form>
        <div className="table-wrap"><table>
          <thead><tr><th></th><th>Name</th><th>Category</th><th>Runs</th><th>Actions</th></tr></thead>
          <tbody>
            {blocks.map((b) => (
              <tr key={b.id}>
                <td><BlockImage src={b.imageUrl} name={b.name} size="sm" /></td>
                <td><Link className="player" href={`/blocks/${b.id}`}>{b.name}</Link></td>
                <td>{b.category}</td>
                <td>{b.runCount}</td>
                <td className="row">
                  <Link className="btn btn-sm" href={`/admin/blocks?edit=${b.id}`}>Edit</Link>
                  <form action={deleteBlock.bind(null, b.id)}>
                    <ConfirmButton label="Delete" confirm={`Delete ${b.name} and all of its runs? This cannot be undone.`} />
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </section>
    </div>
  );
}
