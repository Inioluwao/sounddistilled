"use client";

import { SubmitButton } from "./SubmitButton";

/** A submit button that asks "Are you sure?" before a destructive action. */
export function ConfirmButton({
  message,
  children,
  className = "btn btn-danger",
  formAction,
}: {
  message: string;
  children: React.ReactNode;
  className?: string;
  formAction?: (formData: FormData) => void | Promise<void>;
}) {
  return (
    <SubmitButton
      className={className}
      formAction={formAction}
      busyText="Deleting"
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </SubmitButton>
  );
}
