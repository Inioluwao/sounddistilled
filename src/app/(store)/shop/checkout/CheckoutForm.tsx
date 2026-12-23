"use client";

import Link from "next/link";
import { useActionState } from "react";
import { placeOrder, type CheckoutState } from "../../actions";

export function CheckoutForm({ methods, initial, policyLinks = [] }: { methods: { value: string; label: string }[]; initial?: Record<string, string>; policyLinks?: { slug: string; title: string }[] }) {
  const [state, action, pending] = useActionState<CheckoutState, FormData>(placeOrder, {});
  const v = state.values ?? initial ?? {};
  return (
    <form action={action} className="checkout-form" noValidate>
      {state.error && (
        <div className="notice notice-error" role="alert">
          {state.error}
        </div>
      )}
      <fieldset>
        <legend>Your details</legend>
        <div className="field">
          <label htmlFor="customerName">Full name</label>
          <input id="customerName" name="customerName" autoComplete="name" required defaultValue={v.customerName} />
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" name="email" type="email" autoComplete="email" required defaultValue={v.email} />
          </div>
          <div className="field">
            <label htmlFor="phone">Phone number</label>
            <input id="phone" name="phone" type="tel" autoComplete="tel" required defaultValue={v.phone} />
          </div>
        </div>
      </fieldset>
      <fieldset>
        <legend>Delivery address</legend>
        <div className="field">
          <label htmlFor="address">Street address</label>
          <textarea id="address" name="address" autoComplete="street-address" required defaultValue={v.address} style={{ minHeight: 70 }} />
        </div>
        <div className="field">
          <label htmlFor="city">Town or city</label>
          <input id="city" name="city" autoComplete="address-level2" required defaultValue={v.city} />
        </div>
        <div className="field">
          <label htmlFor="notes">
            Notes for us <span className="hint">Optional</span>
          </label>
          <textarea id="notes" name="notes" defaultValue={v.notes} style={{ minHeight: 70 }} />
        </div>
      </fieldset>
      <fieldset>
        <legend>Payment</legend>
        {methods.length === 0 ? (
          <p className="field-error">Online ordering isn&apos;t open yet. Please contact us to order.</p>
        ) : (
          methods.map((m, i) => (
            <div className="field field-check" key={m.value}>
              <input id={`pm-${m.value}`} type="radio" name="paymentMethod" value={m.value} defaultChecked={v.paymentMethod ? v.paymentMethod === m.value : i === 0} />
              <label htmlFor={`pm-${m.value}`}>{m.label}</label>
            </div>
          ))
        )}
      </fieldset>
      <button type="submit" className="btn btn-primary btn-block" disabled={pending || methods.length === 0}>
        {pending ? "Placing your order…" : "Place order"}
      </button>
      {policyLinks.length > 0 && (
        <p className="muted checkout-policies">
          Before you order, see our{" "}
          {policyLinks.map((p, i) => (
            <span key={p.slug}>
              {i > 0 && (i === policyLinks.length - 1 ? " and " : ", ")}
              <Link href={`/policies/${p.slug}`}>{p.title.toLowerCase()}</Link>
            </span>
          ))}
          .
        </p>
      )}
    </form>
  );
}
