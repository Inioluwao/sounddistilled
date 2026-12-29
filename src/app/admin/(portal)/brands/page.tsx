import { SubmitButton } from "@/components/SubmitButton";
import Link from "next/link";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Flash } from "@/components/Flash";
import { db } from "@/lib/db";
import { createBrand, deleteBrand, updateBrand } from "./actions";

export const metadata = { title: "Brands" };

export default async function BrandsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const brands = await db.brand.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { products: true, series: true } } },
  });
  return (
    <>
      <div className="page-head">
        <h1>Brands</h1>
      </div>
      <Flash params={params} />

      <section className="card">
        <h2>Add a brand</h2>
        <form action={createBrand}>
          <div className="field-row">
            <div className="field">
              <label htmlFor="new-name">Brand name</label>
              <input id="new-name" name="name" type="text" required placeholder="e.g. JBL" />
            </div>
            <div className="field">
              <label htmlFor="new-website">
                Website <span className="hint">Optional</span>
              </label>
              <input id="new-website" name="website" type="text" />
            </div>
          </div>
          <div className="field">
            <label htmlFor="new-description">
              Description <span className="hint">Optional</span>
            </label>
            <textarea id="new-description" name="description" style={{ minHeight: 80 }} />
          </div>
          <SubmitButton className="btn btn-primary">
            Add brand
          </SubmitButton>
        </form>
      </section>

      <section className="card">
        <h2>All brands</h2>
        {brands.length === 0 ? (
          <p className="muted">No brands yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Brand</th>
                  <th scope="col">Products</th>
                  <th scope="col">Series</th>
                  <th scope="col">
                    <span className="visually-hidden">Edit</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {brands.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <strong>{b.name}</strong>
                      {b.website && <div className="muted">{b.website}</div>}
                    </td>
                    <td>
                      <Link href={`/admin/products?brand=${b.id}`}>{b._count.products}</Link>
                    </td>
                    <td>{b._count.series}</td>
                    <td>
                      <details className="inline-edit">
                        <summary>
                          Edit <span className="visually-hidden">{b.name}</span>
                        </summary>
                        <form action={updateBrand.bind(null, b.id)}>
                          <div className="field">
                            <label htmlFor={`name-${b.id}`}>Brand name</label>
                            <input id={`name-${b.id}`} name="name" type="text" defaultValue={b.name} required />
                          </div>
                          <div className="field">
                            <label htmlFor={`web-${b.id}`}>Website</label>
                            <input id={`web-${b.id}`} name="website" type="text" defaultValue={b.website ?? ""} />
                          </div>
                          <div className="field">
                            <label htmlFor={`desc-${b.id}`}>Description</label>
                            <textarea id={`desc-${b.id}`} name="description" defaultValue={b.description ?? ""} style={{ minHeight: 80 }} />
                          </div>
                          <div className="actions">
                            <SubmitButton className="btn btn-primary btn-small">
                              Save
                            </SubmitButton>
                            <ConfirmButton
                              className="btn btn-danger btn-small"
                              formAction={deleteBrand.bind(null, b.id)}
                              message={`Delete the brand "${b.name}"? Its series will be kept without a brand.`}
                            >
                              Delete
                            </ConfirmButton>
                          </div>
                        </form>
                      </details>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
