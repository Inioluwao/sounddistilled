"use client";

import { useActionState } from "react";
import { submitReview, type ReviewState } from "./review-actions";

export function ReviewForm({ productId }: { productId: string }) {
  const [state, action, pending] = useActionState<ReviewState, FormData>(submitReview, {});
  if (state.sent)
    return (
      <p className="notice notice-success" role="status">
        Thank you. Your review will show here once the shop has checked it.
      </p>
    );
  const v = state.values ?? {};
  return (
    <form action={action} className="review-form" noValidate>
      <h3>Write a review</h3>
      <input type="hidden" name="productId" value={productId} />
      {state.error && (
        <p className="notice notice-error" role="alert">
          {state.error}
        </p>
      )}
      <div className="field">
        <label htmlFor="review-name">Your name</label>
        <input id="review-name" name="name" type="text" autoComplete="name" maxLength={80} required defaultValue={v.name} />
      </div>
      <fieldset className="review-stars">
        <legend>Rating</legend>
        {[5, 4, 3, 2, 1].map((n) => (
          <span key={n} className="field-check">
            <input id={`review-rating-${n}`} type="radio" name="rating" value={n} defaultChecked={v.rating === String(n)} required />
            <label htmlFor={`review-rating-${n}`}>
              {n} star{n === 1 ? "" : "s"}
            </label>
          </span>
        ))}
      </fieldset>
      <div className="field">
        <label htmlFor="review-body">Your review</label>
        <textarea id="review-body" name="body" rows={4} maxLength={2000} required defaultValue={v.body} />
      </div>
      <div className="visually-hidden" aria-hidden="true">
        <label htmlFor="review-website">Leave this empty</label>
        <input id="review-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <button type="submit" className="btn" disabled={pending}>
        {pending ? "Sending…" : "Send review"}
      </button>
    </form>
  );
}
