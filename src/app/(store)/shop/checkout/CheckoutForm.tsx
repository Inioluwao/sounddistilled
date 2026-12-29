"use client";

import { SubmitButton } from "@/components/SubmitButton";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { placeOrder, setRegion, type CheckoutState } from "../../actions";
import { busy } from "@/lib/busy";
import { Icon, type IconName } from "@/components/Icon";

const SAVED = "sd_checkout_draft";
const STEP1 = ["customerName", "email", "phone", "address", "city"] as const;
const TEXT_FIELDS = [...STEP1, "notes"] as const;

/**
 * Checkout in two steps (Nix 2026-12-25): 1. your details and delivery address, with the delivery
 * location inside the address; 2. payment. Both steps are one form, so nothing is lost going back.
 * Choosing a location reloads the page with that location's prices and delivery fee; what the
 * shopper typed is kept in this tab's sessionStorage over that reload and then removed.
 */
export function CheckoutForm({
  methods,
  initial,
  policyLinks = [],
  regions,
  currentRegion,
  deliveryNote,
  testMode = false,
}: {
  methods: { value: string; label: string; icon?: IconName; note?: string }[];
  /** CARD-PAYMENTS-SWITCH: card payments shown in test mode (never on the live site). */
  testMode?: boolean;
  initial?: Record<string, string>;
  policyLinks?: { slug: string; title: string }[];
  regions: { code: string; name: string }[];
  currentRegion: string | null;
  /** e.g. "Delivery to Lagos: ₦5,000" or "We'll confirm the delivery cost with you". */
  deliveryNote: string;
}) {
  const [state, action] = useActionState<CheckoutState, FormData>(placeOrder, {});
  const v = state.values ?? initial ?? {};
  const [step, setStep] = useState<1 | 2>(1);
  const [stepError, setStepError] = useState<string | null>(null);
  const [bad, setBad] = useState<string[]>([]);
  const form = useRef<HTMLFormElement>(null);
  const regionForm = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);
  const reloading = useRef(false);

  // Put back what was typed before a location change reloaded the page.
  useEffect(() => {
    busy("checkout-region", null);
    try {
      const raw = sessionStorage.getItem(SAVED);
      if (!raw || !form.current) return;
      sessionStorage.removeItem(SAVED);
      const saved = JSON.parse(raw) as Record<string, string>;
      for (const name of TEXT_FIELDS) {
        const el = form.current.elements.namedItem(name) as HTMLInputElement | HTMLTextAreaElement | null;
        if (el && typeof saved[name] === "string" && saved[name]) el.value = saved[name];
      }
      // The reload drops keyboard focus to the top of the page: put it back where the shopper was.
      const was = document.getElementById(saved.focus || "region-select");
      if (was && document.activeElement === document.body) was.focus({ preventScroll: true });
    } catch {}
  }, []);

  // Move focus to the step's heading when the step changes, so screen readers hear where they are.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    heading.current?.focus();
  }, [step]);

  // A server error after Place order: stay on (or go back to) the step that holds the problem.
  useEffect(() => {
    if (!state.error) return;
    if (/name|phone|address|email/i.test(state.error) && !/pay/i.test(state.error)) setStep(1);
  }, [state]);

  // Saved when the location changes, and again if the shopper keeps typing or moves on before the new prices arrive.
  function saveDraft() {
    try {
      const data: Record<string, string> = { focus: document.activeElement?.id ?? "" };
      for (const name of TEXT_FIELDS) {
        const el = form.current?.elements.namedItem(name) as HTMLInputElement | HTMLTextAreaElement | null;
        if (el) data[name] = el.value;
      }
      sessionStorage.setItem(SAVED, JSON.stringify(data));
    } catch {}
  }

  function onRegionChange() {
    reloading.current = true;
    saveDraft();
    busy("checkout-region", "Updating prices");
    regionForm.current?.requestSubmit();
  }

  function next() {
    const f = form.current;
    if (!f) return;
    const value = (n: string) => ((f.elements.namedItem(n) as HTMLInputElement | null)?.value ?? "").trim();
    const missing = STEP1.filter((n) => !value(n));
    const problems = [...missing];
    if (value("email") && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value("email"))) problems.push("email");
    if (value("phone") && !/^[+\d][\d\s()-]{6,19}$/.test(value("phone"))) problems.push("phone");
    setBad(problems);
    if (problems.length) {
      setStepError(
        missing.length ? "Please fill in your name, email, phone number and delivery address." : problems.includes("email") ? "Please enter a valid email address." : "Please enter a valid phone number.",
      );
      (f.elements.namedItem(problems[0]) as HTMLElement | null)?.focus();
      return;
    }
    setStepError(null);
    setStep(2);
  }

  const invalid = (n: string) => (bad.includes(n) ? { "aria-invalid": true as const, "aria-describedby": "step-error" } : {});
  const shown = (n: string) => (form.current?.elements.namedItem(n) as HTMLInputElement | null)?.value ?? v[n] ?? "";
  const regionName = regions.find((r) => r.code === currentRegion)?.name;

  return (
    <>
      {/* The location select belongs to this small form (form="checkout-region"), which can't sit inside the main one. */}
      <form id="checkout-region" ref={regionForm} action={setRegion} hidden>
        <input type="hidden" name="back" value="/shop/checkout" />
      </form>
      {/* Without JavaScript the steps can't switch, so both show as one page. */}
      <noscript>
        <style>{".checkout-form > div[hidden] { display: block; } .checkout-next, .checkout-review { display: none; }"}</style>
      </noscript>
      <form
        ref={form}
        action={action}
        className="checkout-form"
        noValidate
        onInput={() => reloading.current && saveDraft()}
        onFocus={() => reloading.current && saveDraft()}
        onSubmit={(e) => {
          // Enter (or Go on a phone keyboard) in step 1 presses the form's only submit button, Place order,
          // even though it is out of sight. It should move on to payment instead.
          if (step === 1) {
            e.preventDefault();
            next();
          }
        }}
      >
        <ol className="checkout-steps" aria-label="Checkout steps">
          <li aria-current={step === 1 ? "step" : undefined}>
            <span>
              1. Delivery{step === 2 && <span className="visually-hidden"> (done)</span>}
            </span>
            {step === 2 && <Icon name="check" />}
          </li>
          <li aria-current={step === 2 ? "step" : undefined}>2. Payment</li>
        </ol>
        {state.error && (
          <div className="notice notice-error" role="alert">
            {state.error}
          </div>
        )}

        <div hidden={step !== 1}>
          <h2 className="checkout-step-title" tabIndex={-1} ref={step === 1 ? heading : undefined}>
            Step 1 of 2: Delivery
          </h2>
          {stepError && (
            <div className="notice notice-error" role="alert" id="step-error">
              {stepError}
            </div>
          )}
          <fieldset>
            <legend>Your details</legend>
            <div className="field">
              <label htmlFor="customerName">Full name</label>
              <input id="customerName" name="customerName" autoComplete="name" required defaultValue={v.customerName} {...invalid("customerName")} />
            </div>
            <div className="field-row">
              <div className="field">
                <label htmlFor="email">Email</label>
                <input id="email" name="email" type="email" autoComplete="email" required defaultValue={v.email} {...invalid("email")} />
              </div>
              <div className="field">
                <label htmlFor="phone">Phone number</label>
                <input id="phone" name="phone" type="tel" autoComplete="tel" required defaultValue={v.phone} {...invalid("phone")} />
              </div>
            </div>
          </fieldset>
          <fieldset>
            <legend>Delivery address</legend>
            <div className="field">
              <label htmlFor="region-select">
                State or area <span className="hint">Prices and the delivery fee update for it.</span>
              </label>
              <select id="region-select" name="region" form="checkout-region" defaultValue={currentRegion ?? ""} onChange={onRegionChange}>
                <option value="">Choose your location</option>
                {regions.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.name}
                  </option>
                ))}
              </select>
              <noscript>
                <button type="submit" form="checkout-region" className="btn btn-small">
                  Update prices
                </button>
              </noscript>
              <p className="muted checkout-delivery-note" aria-live="polite">
                {deliveryNote}
              </p>
            </div>
            <div className="field">
              <label htmlFor="address">Street address</label>
              <textarea id="address" name="address" autoComplete="street-address" required defaultValue={v.address} style={{ minHeight: 70 }} {...invalid("address")} />
            </div>
            <div className="field">
              <label htmlFor="city">Town or city</label>
              <input id="city" name="city" autoComplete="address-level2" required defaultValue={v.city} {...invalid("city")} />
            </div>
            <div className="field">
              <label htmlFor="notes">
                Notes for us <span className="hint">Optional</span>
              </label>
              <textarea id="notes" name="notes" defaultValue={v.notes} style={{ minHeight: 70 }} />
            </div>
          </fieldset>
          <button type="button" className="btn btn-primary btn-block checkout-next" onClick={next}>
            Continue to payment
            <Icon name="arrow" />
          </button>
        </div>

        <div hidden={step !== 2}>
          <h2 className="checkout-step-title" tabIndex={-1} ref={step === 2 ? heading : undefined}>
            Step 2 of 2: Payment
          </h2>
          <div className="checkout-review card">
            <p>
              <strong>Delivering to:</strong> {shown("customerName")}, {shown("address")}, {shown("city")}
              {regionName ? ` (${regionName})` : ""}
            </p>
            <p className="muted">
              {shown("phone")} · {shown("email")}
            </p>
            <button type="button" className="btn-small" onClick={() => setStep(1)}>
              Change delivery details
            </button>
          </div>
          <fieldset>
            <legend>How would you like to pay?</legend>
            {testMode && (
              <p className="notice notice-info pay-test-note">
                Card payments are in test mode on this preview. You&apos;ll see the payment step, but no order is saved and no money is taken.
              </p>
            )}
            {methods.length === 0 ? (
              <p className="field-error">Online ordering isn&apos;t open yet. Please contact us to order.</p>
            ) : (
              <div className="pay-options">
                {methods.map((m, i) => (
                  <div className="pay-option" key={m.value}>
                    <input
                      id={`pm-${m.value}`}
                      type="radio"
                      name="paymentMethod"
                      value={m.value}
                      defaultChecked={v.paymentMethod ? v.paymentMethod === m.value : i === 0}
                      aria-describedby={m.note ? `pm-${m.value}-note` : undefined}
                    />
                    <label htmlFor={`pm-${m.value}`}>
                      {m.icon && <Icon name={m.icon} />}
                      <span>{m.label}</span>
                    </label>
                    {m.note && (
                      <span id={`pm-${m.value}-note`} className="pay-option-note">
                        {m.note}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </fieldset>
          <SubmitButton className="btn btn-primary btn-block" disabled={methods.length === 0} busyText="Placing your order">
            <Icon name="lock" />
            Place order
          </SubmitButton>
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
        </div>
      </form>
    </>
  );
}
