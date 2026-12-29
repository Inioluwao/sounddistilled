"use client";

import { SubmitButton } from "@/components/SubmitButton";
import { useActionState } from "react";
import { createManualOrder, type ManualOrderState } from "./actions";

type Choice = { value: string; label: string };

export function ManualOrderForm({
  items,
  regions,
  methods,
  rows,
  currency,
  emailsOn,
}: {
  items: Choice[];
  regions: Choice[];
  methods: Choice[];
  rows: number;
  currency: string;
  emailsOn: boolean;
}) {
  const [state, action] = useActionState<ManualOrderState, FormData>(createManualOrder, {});
  const v = state.values ?? {};
  return (
    <form action={action} className="card" noValidate>
      {state.error && (
        <div className="notice notice-error" role="alert">
          {state.error}
        </div>
      )}
      <h2>Customer</h2>
      <div className="field-row">
        <div className="field">
          <label htmlFor="customerName">Name</label>
          <input id="customerName" name="customerName" type="text" required defaultValue={v.customerName} />
        </div>
        <div className="field">
          <label htmlFor="phone">Phone</label>
          <input id="phone" name="phone" type="tel" required defaultValue={v.phone} />
        </div>
        <div className="field">
          <label htmlFor="email">
            Email <span className="hint">Optional.</span>
          </label>
          <input id="email" name="email" type="email" defaultValue={v.email} />
        </div>
      </div>

      <h2>Items</h2>
      <p className="card-note">Pick up to {rows} items. Leave the price empty to use the current price (for the location chosen below).</p>
      <div className="table-wrap">
        <table className="options-table">
          <thead>
            <tr>
              <th scope="col">Product</th>
              <th scope="col">Quantity</th>
              <th scope="col">Price each ({currency}), optional</th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rows }, (_, i) => (
              <tr key={i}>
                <td>
                  <select aria-label={`Item ${i + 1}`} name={`item_${i}`} defaultValue={v[`item_${i}`] ?? ""}>
                    <option value="">{i === 0 ? "Choose a product" : "None"}</option>
                    {items.map((it) => (
                      <option key={it.value} value={it.value}>
                        {it.label}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  <input aria-label={`Item ${i + 1} quantity`} name={`qty_${i}`} type="number" min={1} step={1} defaultValue={v[`qty_${i}`] ?? "1"} />
                </td>
                <td>
                  <input aria-label={`Item ${i + 1} price each`} name={`price_${i}`} type="text" inputMode="decimal" defaultValue={v[`price_${i}`]} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Delivery</h2>
      <div className="field-row">
        <div className="field">
          <label htmlFor="regionId">Location</label>
          <select id="regionId" name="regionId" defaultValue={v.regionId ?? ""}>
            <option value="">Not set</option>
            {regions.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="city">City</label>
          <input id="city" name="city" type="text" defaultValue={v.city} />
        </div>
        <div className="field">
          <label htmlFor="deliveryFee">
            Delivery fee ({currency}) <span className="hint">Empty = to be agreed. 0 = free or collected.</span>
          </label>
          <input id="deliveryFee" name="deliveryFee" type="text" inputMode="decimal" defaultValue={v.deliveryFee} />
        </div>
      </div>
      <div className="field">
        <label htmlFor="address">
          Address <span className="hint">Leave empty if the customer collects from the shop.</span>
        </label>
        <input id="address" name="address" type="text" defaultValue={v.address} />
      </div>
      <div className="field">
        <label htmlFor="notes">Customer&apos;s note</label>
        <textarea id="notes" name="notes" rows={2} defaultValue={v.notes} />
      </div>

      <h2>Payment and status</h2>
      <div className="field-row">
        <div className="field">
          <label htmlFor="paymentMethod">Paid by</label>
          <select id="paymentMethod" name="paymentMethod" defaultValue={v.paymentMethod ?? "IN_PERSON"}>
            {methods.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="paymentStatus">Payment</label>
          <select id="paymentStatus" name="paymentStatus" defaultValue={v.paymentStatus ?? "UNPAID"}>
            <option value="UNPAID">Not paid yet</option>
            <option value="PAID">Paid</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="status">Status</label>
          <select id="status" name="status" defaultValue={v.status ?? "PROCESSING"}>
            <option value="PROCESSING">Being prepared</option>
            <option value="DELIVERED">Already handed over</option>
          </select>
        </div>
      </div>
      {emailsOn && (
        <div className="field field-check">
          <input id="emailCustomer" name="emailCustomer" type="checkbox" defaultChecked={v.emailCustomer === "on"} />
          <label htmlFor="emailCustomer">Email the customer an order confirmation (needs their email)</label>
        </div>
      )}
      <div className="actions">
        <SubmitButton className="btn btn-primary">
          Save order
        </SubmitButton>
      </div>
    </form>
  );
}
