import { SubmitButton } from "@/components/SubmitButton";
import Link from "next/link";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Flash } from "@/components/Flash";
import { descendantIds, getCategoryList, type FlatCategory } from "@/lib/categories";
import { createCategory, deleteCategory, updateCategory } from "./actions";

export const metadata = { title: "Categories" };

export default async function CategoriesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const editing = typeof params.edit === "string" ? params.edit : null;
  const list = await getCategoryList();
  const children = (parentId: string | null) => list.filter((c) => c.parentId === parentId);

  const ParentSelect = ({ id, current, exclude }: { id: string; current: string | null; exclude?: Set<string> }) => (
    <select id={id} name="parentId" defaultValue={current ?? ""}>
      <option value="">(Top level)</option>
      {list
        .filter((c) => !exclude?.has(c.id))
        .map((c) => (
          <option key={c.id} value={c.id}>
            {c.path}
          </option>
        ))}
    </select>
  );

  const renderBranch = (parentId: string | null) => {
    const kids = children(parentId);
    if (!kids.length) return null;
    return (
      <ul className={parentId ? undefined : "tree"}>
        {kids.map((c) => (
          <li key={c.id} id={`cat-${c.id}`}>
            <CategoryRow category={c} />
            {renderBranch(c.id)}
          </li>
        ))}
      </ul>
    );
  };

  function CategoryRow({ category: c }: { category: FlatCategory }) {
    return (
      <div>
        <div className="tree-item">
          <span>
            <strong>{c.name}</strong>{" "}
            <span className="count">
              {c.productCount} product{c.productCount === 1 ? "" : "s"}
            </span>
          </span>
          {editing === c.id ? (
            <Link href={`/admin/categories#cat-${c.id}`}>Close</Link>
          ) : (
            <Link href={`/admin/categories?edit=${c.id}#cat-${c.id}`}>
              Edit <span className="visually-hidden">{c.path}</span>
            </Link>
          )}
        </div>
        {editing === c.id && (
          <div className="inline-edit-panel">
            <form action={updateCategory.bind(null, c.id)}>
              <div className="field">
                <label htmlFor={`name-${c.id}`}>Name</label>
                <input id={`name-${c.id}`} name="name" type="text" defaultValue={c.name} required autoFocus />
              </div>
              <div className="field">
                <label htmlFor={`parent-${c.id}`}>Sits under</label>
                <ParentSelect id={`parent-${c.id}`} current={c.parentId} exclude={descendantIds(list, c.id)} />
              </div>
              <div className="field">
                <label htmlFor={`order-${c.id}`}>
                  Position <span className="hint">Lower numbers show first.</span>
                </label>
                <input id={`order-${c.id}`} name="sortOrder" type="number" defaultValue={c.sortOrder} />
              </div>
              <div className="actions">
                <SubmitButton className="btn btn-primary btn-small">
                  Save
                </SubmitButton>
                <ConfirmButton
                  className="btn btn-danger btn-small"
                  formAction={deleteCategory.bind(null, c.id)}
                  message={`Delete the category "${c.path}"?`}
                >
                  Delete
                </ConfirmButton>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      <div className="page-head">
        <h1>Categories</h1>
      </div>
      <Flash params={params} />

      <section className="card">
        <h2>Add a category</h2>
        <form action={createCategory} className="field-row" style={{ alignItems: "end" }}>
          <div className="field">
            <label htmlFor="new-name">Name</label>
            <input id="new-name" name="name" type="text" required />
          </div>
          <div className="field">
            <label htmlFor="new-parent">Sits under</label>
            <ParentSelect id="new-parent" current={null} />
          </div>
          <div className="field">
            <SubmitButton className="btn btn-primary">
              Add category
            </SubmitButton>
          </div>
        </form>
      </section>

      <section className="card">
        <h2>All categories</h2>
        <p className="card-note">
          {list.length} categories. Choose "Edit" to rename one, move it under another, or delete it.
        </p>
        {renderBranch(null)}
      </section>
    </>
  );
}
