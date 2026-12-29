import { SubmitButton } from "@/components/SubmitButton";
import Link from "next/link";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Flash } from "@/components/Flash";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { describeCode } from "@/lib/discounts";
import { formatMoney } from "@/lib/money";
import { getSettings } from "@/lib/settings";
import { createDiscount, deleteDiscount, toggleDiscount } from "./actions";

export const metadata = { title: "Discount codes" };

const day = (d: Date | null) => (d ? d.toLocaleDateString("en-NG", { dateStyle: "medium", timeZone: "Africa/Lagos" }) : "");

export default async function DiscountsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const [codes, settings] = await Promise.all([db.discountCode.findMany({ orderBy: { createdAt: "desc" } }), getSettings()]);
  const { currency } = settings;
  if (settings.discountsEnabled !== "yes") {
    return (
      <>
        <div className="page-head">
          <h1>Discount codes</h1>
        </div>
        <p className="notice notice-info">
          Discount codes are turned off, so shoppers don&apos;t see a code box. Turn them on in <Link href="/admin/settings">Settings</Link>, under Advanced.
          {codes.length > 0 && ` Your ${codes.length} saved code${codes.length === 1 ? " is" : "s are"} kept.`}
        </p>
      </>
    );
  }
  const now = new Date();
  const state = (c: (typeof codes)[number]) =>
    !c.active ? "Off" : c.endsAt && c.endsAt < now ? "Expired" : c.startsAt && c.startsAt > now ? `Starts ${day(c.startsAt)}` : c.maxUses !== null && c.uses >= c.maxUses ? "Used up" : "Working";
  return (
    <>
      <div className="page-head">
        <h1>Discount codes</h1>
      </div>
      <Flash params={await searchParams} />
      <p className="muted">Customers type a code in their cart. The discount comes off the products, not the delivery fee.</p>

      <section className="card">
        <h2>New code</h2>
        <form action={createDiscount}>
          <div className="field-row">
            <div className="field">
              <label htmlFor="d-code">
                Code <span className="hint">e.g. XMAS10</span>
              </label>
              <input id="d-code" name="code" required autoCapitalize="characters" />
            </div>
            <div className="field">
              <label htmlFor="d-kind">Type</label>
              <select id="d-kind" name="kind" defaultValue="PERCENT">
                <option value="PERCENT">Percentage off</option>
                <option value="FIXED">Amount off ({currency})</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="d-value">
                How much <span className="hint">10 for 10%, or an amount</span>
              </label>
              <input id="d-value" name="value" inputMode="decimal" required />
            </div>
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="d-min">
                Smallest cart ({currency}) <span className="hint">Optional</span>
              </label>
              <input id="d-min" name="minSubtotal" inputMode="decimal" />
            </div>
            <div className="field">
              <label htmlFor="d-max">
                Use limit <span className="hint">Optional, total orders</span>
              </label>
              <input id="d-max" name="maxUses" inputMode="numeric" />
            </div>
            <div className="field">
              <label htmlFor="d-start">
                Starts <span className="hint">Optional</span>
              </label>
              <input id="d-start" name="startsAt" type="date" />
            </div>
            <div className="field">
              <label htmlFor="d-end">
                Ends <span className="hint">Optional, last day it works</span>
              </label>
              <input id="d-end" name="endsAt" type="date" />
            </div>
          </div>
          <SubmitButton className="btn btn-primary">
            Add code
          </SubmitButton>
        </form>
      </section>

      <section className="card">
        {codes.length === 0 ? (
          <p className="muted">No discount codes yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Code</th>
                  <th scope="col">Discount</th>
                  <th scope="col">Rules</th>
                  <th scope="col">Used</th>
                  <th scope="col">Now</th>
                  <th scope="col">
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {codes.map((c) => (
                  <tr key={c.id}>
                    <th scope="row">{c.code}</th>
                    <td>{describeCode(c, currency)}</td>
                    <td>
                      {[
                        c.minSubtotal ? `Cart of ${formatMoney(c.minSubtotal, currency)} or more` : "",
                        c.startsAt ? `From ${day(c.startsAt)}` : "",
                        c.endsAt ? `Until ${day(c.endsAt)}` : "",
                      ]
                        .filter(Boolean)
                        .join(" · ") || "None"}
                    </td>
                    <td>
                      {c.uses}
                      {c.maxUses !== null && ` of ${c.maxUses}`}
                    </td>
                    <td>{state(c)}</td>
                    <td>
                      <form action={toggleDiscount.bind(null, c.id)} className="actions">
                        <SubmitButton className="btn-small">
                          {c.active ? "Turn off" : "Turn on"} <span className="visually-hidden">{c.code}</span>
                        </SubmitButton>
                        <ConfirmButton className="btn btn-danger btn-small" formAction={deleteDiscount.bind(null, c.id)} message={`Delete the code ${c.code}?`}>
                          Delete <span className="visually-hidden">{c.code}</span>
                        </ConfirmButton>
                      </form>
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
