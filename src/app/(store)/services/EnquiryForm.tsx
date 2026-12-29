"use client";

import { SubmitButton } from "@/components/SubmitButton";
import { Icon } from "@/components/Icon";

import { useActionState } from "react";
import { sendEnquiry, type EnquiryState } from "./actions";

export function EnquiryForm({ service, eventDetails, initialMessage }: { service: string; eventDetails?: boolean; initialMessage?: string }) {
  const [state, action] = useActionState<EnquiryState, FormData>(sendEnquiry, {});
  if (state.sent) {
    return (
      <div className="notice notice-success" role="status">
        Thank you. We&apos;ve received your message and will get back to you soon.
      </div>
    );
  }
  const v = state.values ?? {};
  return (
    <form action={action} className="checkout-form" noValidate>
      {state.error && (
        <div className="notice notice-error" role="alert">
          {state.error}
        </div>
      )}
      <input type="hidden" name="service" value={service} />
      <fieldset>
        <legend>Send us a message</legend>
        <div className="field-row">
          <div className="field">
            <label htmlFor="enq-name">Your name</label>
            <input id="enq-name" name="name" autoComplete="name" required defaultValue={v.name} />
          </div>
          <div className="field">
            <label htmlFor="enq-phone">Phone number</label>
            <input id="enq-phone" name="phone" type="tel" autoComplete="tel" required defaultValue={v.phone} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="enq-email">
            Email <span className="hint">Optional</span>
          </label>
          <input id="enq-email" name="email" type="email" autoComplete="email" defaultValue={v.email} />
        </div>
        {eventDetails && (
          <div className="field-row">
            <div className="field">
              <label htmlFor="enq-date">Event date</label>
              <input id="enq-date" name="eventDate" type="date" defaultValue={v.eventDate} />
            </div>
            <div className="field">
              <label htmlFor="enq-location">Venue or town</label>
              <input id="enq-location" name="location" defaultValue={v.location} />
            </div>
          </div>
        )}
        <div className="field">
          <label htmlFor="enq-message">{eventDetails ? "What do you need? (equipment, audience size…)" : "How can we help?"}</label>
          <textarea id="enq-message" name="message" required defaultValue={v.message ?? initialMessage} />
        </div>
        <div className="visually-hidden" aria-hidden="true">
          <label htmlFor="enq-website">Leave this empty</label>
          <input id="enq-website" name="website" tabIndex={-1} autoComplete="off" />
        </div>
        <SubmitButton className="btn btn-primary" busyText="Sending">
          <Icon name="chat" />
          Send message
        </SubmitButton>
      </fieldset>
    </form>
  );
}
