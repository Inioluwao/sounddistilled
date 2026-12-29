"use client";

import { useEffect, useState } from "react";

const WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

/**
 * Star rating for a review (Nix 2026-12-29: "dynamically updating stars for the reviews"). Five real radio buttons, one
 * under each star: arrow keys, labels and "3 of 5" come from the browser. The stars up to the chosen one fill in, and
 * up to the one under the mouse while choosing; that part is CSS only (globals.css, .star-picker), so it works without JavaScript.
 */
export function StarPicker({ chosen }: { chosen?: string }) {
  const [rating, setRating] = useState(Number(chosen) || 0);
  // After a failed send the form is put back to what was sent.
  useEffect(() => setRating(Number(chosen) || 0), [chosen]);
  return (
    <fieldset className="star-picker">
      <legend>Rating</legend>
      <div className="star-row">
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className="star">
            <input id={`review-rating-${n}`} type="radio" name="rating" value={n} defaultChecked={chosen === String(n)} onChange={() => setRating(n)} required />
            <label htmlFor={`review-rating-${n}`}>
              <svg viewBox="0 0 24 24" width="36" height="36" aria-hidden="true">
                <path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.4-5.8-3-5.8 3 1.1-6.4L2.6 9.4l6.5-.9z" />
              </svg>
              <span className="visually-hidden">
                {n} star{n === 1 ? "" : "s"}, {WORDS[n].toLowerCase()}
              </span>
            </label>
          </span>
        ))}
        {/* The radio itself is announced, so this line is for the eye only. */}
        <span className="star-words" aria-hidden="true">
          {rating ? `${rating} out of 5: ${WORDS[rating]}` : "Choose from 1 to 5 stars"}
        </span>
      </div>
    </fieldset>
  );
}
