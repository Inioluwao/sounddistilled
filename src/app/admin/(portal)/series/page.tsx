import { SubmitButton } from "@/components/SubmitButton";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Flash } from "@/components/Flash";
import { db } from "@/lib/db";
import { createSeries, deleteSeries, updateSeries } from "./actions";

export const metadata = { title: "Series" };

export default async function SeriesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const [series, brands] = await Promise.all([
    db.series.findMany({
      orderBy: [{ brand: { name: "asc" } }, { name: "asc" }],
      include: { brand: true, _count: { select: { products: true } } },
    }),
    db.brand.findMany({ orderBy: { name: "asc" } }),
  ]);

  const BrandSelect = ({ id, current }: { id: string; current: string | null }) => (
    <select id={id} name="brandId" defaultValue={current ?? ""}>
      <option value="">No brand</option>
      {brands.map((b) => (
        <option key={b.id} value={b.id}>
          {b.name}
        </option>
      ))}
    </select>
  );

  return (
    <>
      <div className="page-head">
        <h1>Series</h1>
      </div>
      <Flash params={params} />
      <p className="muted">A series is a product range, like a brand's line of speakers. Products can be linked to one.</p>

      <section className="card">
        <h2>Add a series</h2>
        <form action={createSeries}>
          <div className="field-row">
            <div className="field">
              <label htmlFor="new-name">Series name</label>
              <input id="new-name" name="name" type="text" required placeholder="e.g. VRX" />
            </div>
            <div className="field">
              <label htmlFor="new-brand">
                Brand <span className="hint">Optional. Leave as "No brand" for non-official stock.</span>
              </label>
              <BrandSelect id="new-brand" current={null} />
            </div>
          </div>
          <div className="field">
            <label htmlFor="new-description">
              Description <span className="hint">Optional</span>
            </label>
            <textarea id="new-description" name="description" style={{ minHeight: 80 }} />
          </div>
          <SubmitButton className="btn btn-primary">
            Add series
          </SubmitButton>
        </form>
      </section>

      <section className="card">
        <h2>All series</h2>
        {series.length === 0 ? (
          <p className="muted">No series yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Series</th>
                  <th scope="col">Brand</th>
                  <th scope="col">Products</th>
                  <th scope="col">
                    <span className="visually-hidden">Edit</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {series.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <strong>{s.name}</strong>
                    </td>
                    <td>{s.brand?.name ?? <span className="muted">No brand</span>}</td>
                    <td>{s._count.products}</td>
                    <td>
                      <details className="inline-edit">
                        <summary>
                          Edit <span className="visually-hidden">{s.name}</span>
                        </summary>
                        <form action={updateSeries.bind(null, s.id)}>
                          <div className="field">
                            <label htmlFor={`name-${s.id}`}>Series name</label>
                            <input id={`name-${s.id}`} name="name" type="text" defaultValue={s.name} required />
                          </div>
                          <div className="field">
                            <label htmlFor={`brand-${s.id}`}>Brand</label>
                            <BrandSelect id={`brand-${s.id}`} current={s.brandId} />
                          </div>
                          <div className="field">
                            <label htmlFor={`desc-${s.id}`}>Description</label>
                            <textarea id={`desc-${s.id}`} name="description" defaultValue={s.description ?? ""} style={{ minHeight: 80 }} />
                          </div>
                          <div className="actions">
                            <SubmitButton className="btn btn-primary btn-small">
                              Save
                            </SubmitButton>
                            <ConfirmButton
                              className="btn btn-danger btn-small"
                              formAction={deleteSeries.bind(null, s.id)}
                              message={`Delete the series "${s.name}"?`}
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
