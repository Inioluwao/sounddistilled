"use client";

import { useRef, useState } from "react";

/** Textarea for one policy page, with a button that loads the starting draft. */
export function PolicyEditor({ initial, draft, title }: { initial: string; draft: string; title: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [status, setStatus] = useState("");
  return (
    <>
      <div className="field">
        <label htmlFor="policy-text">
          {title}{" "}
          <span className="hint">
            Blank lines start a new paragraph. Start a line with ## for a heading. Leave empty and save to remove the page from the shop.
          </span>
        </label>
        <textarea id="policy-text" name="text" ref={ref} rows={18} defaultValue={initial} maxLength={20000} />
      </div>
      <p className="actions">
        <button
          type="button"
          className="btn"
          onClick={() => {
            if (!ref.current) return;
            if (ref.current.value.trim() && !window.confirm("Replace what's in the box with the starting draft?")) return;
            ref.current.value = draft;
            ref.current.focus();
            setStatus("Starting draft loaded. Fill in every part in [[double brackets]] before saving.");
          }}
        >
          Load a starting draft
        </button>
      </p>
      <p role="status" className="muted">
        {status}
      </p>
    </>
  );
}
