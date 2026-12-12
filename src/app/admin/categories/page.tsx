import type { Metadata } from "next";
import { Suspense } from "react";
import { deleteCategory, saveCategory } from "@/app/actions";
import { ActionForm, ConfirmButton } from "@/components/action-form";
import { listCategories } from "@/lib/queries";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Manage categories" };

export default function AdminCategoriesPage() {
  return (
    <Suspense fallback={<p className="muted">Loading categories…</p>}>
      <CategoryManager />
    </Suspense>
  );
}

async function CategoryManager() {
  await requireAdmin();
  const categories = await listCategories();
  return (
    <div className="stack">
      <section className="stack panel" aria-labelledby="new-category-heading">
        <h2 id="new-category-heading">Add category</h2>
        <ActionForm action={saveCategory} submitLabel="Add category" resetOnSuccess className="row wrap">
          <label>Name<input name="name" required /></label>
          <label>Order<input name="order" type="number" defaultValue={categories.length} /></label>
        </ActionForm>
      </section>
      <section className="stack" aria-labelledby="categories-heading">
        <h2 id="categories-heading">Categories</h2>
        <p className="faint">Renaming a category moves its blocks along with it. Lower order shows first.</p>
        <ul className="rows">
          {categories.map((c) => (
            <li key={c.id} className="row wrap panel" style={{ alignItems: "end" }}>
              <ActionForm action={saveCategory} submitLabel="Save" className="row wrap">
                <input type="hidden" name="id" value={c.id} />
                <label>Name<input name="name" required defaultValue={c.name} /></label>
                <label>Order<input name="order" type="number" defaultValue={c.order} /></label>
              </ActionForm>
              <form action={deleteCategory.bind(null, c.id)}>
                <ConfirmButton label="Delete" confirm={`Delete the ${c.name} category? Its blocks keep their data but lose the category tab.`} />
              </form>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
