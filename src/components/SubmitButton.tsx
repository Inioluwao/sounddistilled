"use client";

import { useEffect, useId, useRef, useState, type ComponentProps } from "react";
import { useFormStatus } from "react-dom";
import { busy } from "@/lib/busy";

/**
 * A submit button for forms that send something to the server. While the form is on its way:
 * - the pressed button shows a spinner, and BusyIndicator shows and announces `busyText`;
 * - pressing again (or Enter in a field) does nothing, so nothing is sent twice. The button uses aria-disabled rather
 *   than disabled, which would drop keyboard focus to the top of the page.
 */
export function SubmitButton({ busyText = "Saving", children, className = "btn", onClick, disabled, ...rest }: ComponentProps<"button"> & { busyText?: string }) {
  const { pending } = useFormStatus();
  const [mine, setMine] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    // Only the pressed button of a form with several says it's working.
    if (!pending || button.current?.form?.dataset.pressed !== id) return;
    setMine(true);
    busy(id, busyText);
    return () => {
      setMine(false);
      busy(id, null);
    };
  }, [pending, id, busyText]);

  return (
    <button
      {...rest}
      ref={button}
      type="submit"
      className={mine ? `${className} is-busy` : className}
      disabled={disabled}
      aria-disabled={pending || undefined}
      onClick={(e) => {
        if (pending) {
          e.preventDefault();
          return;
        }
        onClick?.(e);
        if (!e.defaultPrevented && e.currentTarget.form) e.currentTarget.form.dataset.pressed = id;
      }}
    >
      {mine && <span className="spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}
