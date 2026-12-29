import { SubmitButton } from "@/components/SubmitButton";
import { requireAdmin } from "@/lib/auth";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Flash } from "@/components/Flash";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { toInputAmount } from "@/lib/money";
import { createRegion, deleteRegion, setDeliveryFee, toggleRegion } from "./actions";

export const metadata = { title: "Locations" };

const KIND_LABEL: Record<string, string> = { STATE: "State", COUNTRY: "Country", ZONE: "Delivery zone" };

export default async function RegionsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const params = await searchParams;
  const { currency } = await getSettings();
  const regions = await db.region.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { regionPrices: true } } },
  });
  return (
    <>
      <div className="page-head">
        <h1>Locations</h1>
      </div>
      <Flash params={params} />
      <p className="muted">
        Locations let a product have a different price depending on where the buyer is. Set the prices on each product's
        page. Turned-off locations are hidden there.
      </p>
      <p className="muted">
        Delivery fee: leave it empty to agree the fee with each customer after they order, or enter an amount ({currency}) to add it at
        checkout automatically. 0 means free delivery.
      </p>

      <section className="card">
        <h2>Add a location</h2>
        <form action={createRegion} className="field-row" style={{ alignItems: "end" }}>
          <div className="field">
            <label htmlFor="new-name">Name</label>
            <input id="new-name" name="name" type="text" required placeholder="e.g. Lagos Island" />
          </div>
          <div className="field">
            <label htmlFor="new-code">
              Short code <span className="hint">Unique, e.g. LAG-ISLAND</span>
            </label>
            <input id="new-code" name="code" type="text" required />
          </div>
          <div className="field">
            <label htmlFor="new-kind">Kind</label>
            <select id="new-kind" name="kind" defaultValue="ZONE">
              <option value="STATE">State</option>
              <option value="COUNTRY">Country</option>
              <option value="ZONE">Delivery zone</option>
            </select>
          </div>
          <div className="field">
            <SubmitButton className="btn btn-primary">
              Add location
            </SubmitButton>
          </div>
        </form>
      </section>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Location</th>
              <th scope="col">Kind</th>
              <th scope="col">Products with own price</th>
              <th scope="col">Delivery fee ({currency})</th>
              <th scope="col">In use</th>
              <th scope="col">
                <span className="visually-hidden">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {regions.map((r) => (
              <tr key={r.id} id={`region-${r.id}`}>
                <td>
                  <strong>{r.name}</strong> <span className="muted">{r.code}</span>
                </td>
                <td>{KIND_LABEL[r.kind] ?? r.kind}</td>
                <td>{r._count.regionPrices}</td>
                <td>
                  <form action={setDeliveryFee.bind(null, r.id)} className="actions">
                    <label htmlFor={`fee-${r.id}`} className="visually-hidden">
                      Delivery fee for {r.name}
                    </label>
                    <input
                      id={`fee-${r.id}`}
                      name="deliveryFee"
                      type="text"
                      inputMode="decimal"
                      defaultValue={toInputAmount(r.deliveryFee)}
                      placeholder="To be confirmed"
                      style={{ width: 130 }}
                    />
                    <SubmitButton className="btn-small">
                      Save <span className="visually-hidden">delivery fee for {r.name}</span>
                    </SubmitButton>
                  </form>
                </td>
                <td>{r.active ? "On" : <span className="muted">Off</span>}</td>
                <td>
                  <form action={toggleRegion.bind(null, r.id)} className="actions">
                    <SubmitButton className="btn-small">
                      {r.active ? "Turn off" : "Turn on"} <span className="visually-hidden">{r.name}</span>
                    </SubmitButton>
                    <ConfirmButton
                      className="btn btn-danger btn-small"
                      formAction={deleteRegion.bind(null, r.id)}
                      message={`Delete "${r.name}" and any prices set for it?`}
                    >
                      Delete <span className="visually-hidden">{r.name}</span>
                    </ConfirmButton>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
