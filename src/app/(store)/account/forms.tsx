"use client";

import { Icon } from "@/components/Icon";

import Link from "next/link";
import { useActionState } from "react";
import { changePassword, register, requestReset, resetPassword, signIn, updateDetails, type FormState } from "./actions";

function Notice({ state, id }: { state: FormState; id: string }) {
  if (state.error) return <div className="notice notice-error" role="alert" id={id}>{state.error}</div>;
  if (state.ok) return <div className="notice notice-success" role="status" id={id}>{state.ok}</div>;
  return null;
}

export function SignInForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(signIn, {});
  return (
    <form action={action} className="checkout-form" noValidate>
      <Notice state={state} id="signin-msg" />
      <input type="hidden" name="next" value={next} />
      <div className="field">
        <label htmlFor="si-email">Email</label>
        <input id="si-email" name="email" type="email" autoComplete="email" required defaultValue={state.values?.email} />
      </div>
      <div className="field">
        <label htmlFor="si-password">Password</label>
        <input id="si-password" name="password" type="password" autoComplete="current-password" required />
      </div>
      <button type="submit" className="btn btn-primary" disabled={pending}><Icon name="user" />{pending ? "Signing in…" : "Sign in"}</button>
      <p>
        <Link href="/account/reset">Forgot your password?</Link>
      </p>
    </form>
  );
}

export function RegisterForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(register, {});
  const v = state.values ?? {};
  return (
    <form action={action} className="checkout-form" noValidate>
      <Notice state={state} id="reg-msg" />
      <input type="hidden" name="next" value={next} />
      <div className="field">
        <label htmlFor="reg-name">Full name</label>
        <input id="reg-name" name="name" autoComplete="name" required defaultValue={v.name} />
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor="reg-email">Email</label>
          <input id="reg-email" name="email" type="email" autoComplete="email" required defaultValue={v.email} />
        </div>
        <div className="field">
          <label htmlFor="reg-phone">Phone number <span className="hint">Optional</span></label>
          <input id="reg-phone" name="phone" type="tel" autoComplete="tel" defaultValue={v.phone} />
        </div>
      </div>
      <div className="field">
        <label htmlFor="reg-password">Password <span className="hint">At least 8 characters</span></label>
        <input id="reg-password" name="password" type="password" autoComplete="new-password" minLength={8} required />
      </div>
      <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Creating…" : "Create account"}</button>
    </form>
  );
}

type Details = { name: string; phone: string | null; address: string | null; city: string | null };

export function DetailsForm({ initial }: { initial: Details }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateDetails, {});
  const v = state.values ?? { name: initial.name, phone: initial.phone ?? "", address: initial.address ?? "", city: initial.city ?? "" };
  return (
    <form action={action} className="checkout-form" noValidate>
      <Notice state={state} id="details-msg" />
      <div className="field-row">
        <div className="field">
          <label htmlFor="d-name">Full name</label>
          <input id="d-name" name="name" autoComplete="name" required defaultValue={v.name} />
        </div>
        <div className="field">
          <label htmlFor="d-phone">Phone number</label>
          <input id="d-phone" name="phone" type="tel" autoComplete="tel" defaultValue={v.phone} />
        </div>
      </div>
      <div className="field">
        <label htmlFor="d-address">Delivery address <span className="hint">Filled in for you at checkout</span></label>
        <textarea id="d-address" name="address" autoComplete="street-address" defaultValue={v.address} style={{ minHeight: 70 }} />
      </div>
      <div className="field">
        <label htmlFor="d-city">Town or city</label>
        <input id="d-city" name="city" autoComplete="address-level2" defaultValue={v.city} />
      </div>
      <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Saving…" : "Save details"}</button>
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(changePassword, {});
  return (
    <form action={action} className="checkout-form" noValidate>
      <Notice state={state} id="pw-msg" />
      <div className="field-row">
        <div className="field">
          <label htmlFor="pw-current">Current password</label>
          <input id="pw-current" name="current" type="password" autoComplete="current-password" required />
        </div>
        <div className="field">
          <label htmlFor="pw-new">New password <span className="hint">At least 8 characters</span></label>
          <input id="pw-new" name="password" type="password" autoComplete="new-password" minLength={8} required />
        </div>
      </div>
      <button type="submit" className="btn" disabled={pending}>{pending ? "Changing…" : "Change password"}</button>
    </form>
  );
}

export function RequestResetForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(requestReset, {});
  if (state.ok) return <Notice state={state} id="reset-msg" />;
  return (
    <form action={action} className="checkout-form" noValidate>
      <Notice state={state} id="reset-msg" />
      <div className="field">
        <label htmlFor="rr-email">Email</label>
        <input id="rr-email" name="email" type="email" autoComplete="email" required defaultValue={state.values?.email} />
      </div>
      <button type="submit" className="btn btn-primary" disabled={pending}><Icon name="mail" />{pending ? "Sending…" : "Email me a link"}</button>
    </form>
  );
}

export function NewPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(resetPassword, {});
  return (
    <form action={action} className="checkout-form" noValidate>
      <Notice state={state} id="np-msg" />
      <input type="hidden" name="token" value={token} />
      <div className="field">
        <label htmlFor="np-password">New password <span className="hint">At least 8 characters</span></label>
        <input id="np-password" name="password" type="password" autoComplete="new-password" minLength={8} required />
      </div>
      <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Saving…" : "Set new password"}</button>
    </form>
  );
}
