import { SubmitButton } from "@/components/SubmitButton";
import { requireAdmin } from "@/lib/auth";
import Link from "next/link";
import { Flash } from "@/components/Flash";
import { cardPaymentsOn } from "@/lib/card-payments";
import { getPolicies, isPolicySlug, POLICIES, POLICY_DRAFTS } from "@/lib/policies";
import { savePolicy } from "./actions";
import { PolicyEditor } from "./PolicyEditor";

export const metadata = { title: "Policy pages" };

export default async function PoliciesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const params = await searchParams;
  const texts = await getPolicies();
  const edit = typeof params.edit === "string" && isPolicySlug(params.edit) ? params.edit : null;
  const editing = edit ? POLICIES.find((p) => p.slug === edit)! : null;
  return (
    <>
      <div className="page-head">
        <h1>Policy pages</h1>
      </div>
      <Flash params={params} />
      <p className="muted">
        Delivery, returns, terms and privacy pages for the shop. A page shows in the shop footer once it has text.
        {/* CARD-PAYMENTS-SWITCH */}
        {cardPaymentsOn() && " Paystack and Flutterwave usually ask to see these before turning on live payments."}
      </p>
      <section className="card">
        <div className="table-wrap">
          <table>
            <caption className="visually-hidden">Policy pages</caption>
            <thead>
              <tr>
                <th scope="col">Page</th>
                <th scope="col">In the shop</th>
                <th scope="col">
                  <span className="visually-hidden">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {POLICIES.map((p) => (
                <tr key={p.slug}>
                  <td>{p.title}</td>
                  <td>
                    {texts[p.slug].trim() ? (
                      <Link href={`/policies/${p.slug}`}>Shown</Link>
                    ) : (
                      <span className="badge badge-draft">Not written yet</span>
                    )}
                  </td>
                  <td>
                    <Link href={`/admin/policies?edit=${p.slug}#edit`}>
                      Edit<span className="visually-hidden"> {p.title}</span>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {editing && (
        <form action={savePolicy} className="card" id="edit" key={editing.slug}>
          <h2>Edit: {editing.title}</h2>
          <input type="hidden" name="slug" value={editing.slug} />
          <PolicyEditor initial={texts[editing.slug]} draft={POLICY_DRAFTS[editing.slug]} title="Page text" />
          <p className="actions">
            <SubmitButton className="btn btn-primary">
              Save page
            </SubmitButton>
            <Link href="/admin/policies" className="btn">
              Cancel
            </Link>
          </p>
        </form>
      )}
    </>
  );
}
