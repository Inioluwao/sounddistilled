"use client";

import { SubmitButton } from "@/components/SubmitButton";
import { Icon } from "@/components/Icon";

import { useActionState } from "react";
import { trackOrder, type TrackState } from "./actions";

export function TrackForm() {
  const [state, action] = useActionState<TrackState, FormData>(trackOrder, {});
  const v = state.values;
  return (
    <form action={action} className="checkout-form" noValidate>
      {state.error && (
        <div className="notice notice-error" role="alert" id="track-error">
          {state.error}
        </div>
      )}
      <div className="field">
        <label htmlFor="track-number">
          Order number <span className="hint">For example SD-1001</span>
        </label>
        <input id="track-number" name="number" required defaultValue={v?.number} aria-describedby={state.error ? "track-error" : undefined} />
      </div>
      <div className="field">
        <label htmlFor="track-email">Email used for the order</label>
        <input id="track-email" name="email" type="email" autoComplete="email" required defaultValue={v?.email} />
      </div>
      <SubmitButton className="btn btn-primary" busyText="Looking">
        <Icon name="search" />
        Find my order
      </SubmitButton>
    </form>
  );
}
