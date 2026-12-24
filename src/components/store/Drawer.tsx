"use client";

import { useEffect, useId, useRef } from "react";

/**
 * A side panel built on the native <dialog> element (Nix 2026-12-23 mobile feedback).
 * On small screens a button opens it as a modal: the rest of the page can't be reached while it is
 * open (focus stays inside), Esc and the Close button close it, and focus goes back to the button.
 * On wide screens (`inlineFrom` px and up) the panel isn't a dialog at all: its contents show in the
 * page as before and the button is hidden. CSS in globals.css (.drawer) does the switch.
 */
export function Drawer({
  buttonLabel,
  buttonClassName = "btn",
  title,
  side = "left",
  className = "",
  children,
  badge,
}: {
  buttonLabel: React.ReactNode;
  buttonClassName?: string;
  title: string;
  side?: "left" | "right";
  className?: string;
  children: React.ReactNode;
  /** Extra words for screen readers on the button, e.g. "3 items in cart". */
  badge?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const onClose = () => opener.current?.focus();
    // Following a link inside the panel closes it.
    const onClick = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest("a[href]") && dialog.open) dialog.close();
      // A click on the dim backdrop (the dialog box itself, outside its panel) closes it too.
      if (e.target === dialog) dialog.close();
    };
    dialog.addEventListener("close", onClose);
    dialog.addEventListener("click", onClick);
    // Turning the phone sideways into desktop width: don't leave a modal open.
    const wide = window.matchMedia("(min-width: 821px)");
    const onWide = () => wide.matches && dialog.open && dialog.close();
    wide.addEventListener("change", onWide);
    return () => {
      dialog.removeEventListener("close", onClose);
      dialog.removeEventListener("click", onClick);
      wide.removeEventListener("change", onWide);
    };
  }, []);

  return (
    <>
      <button
        type="button"
        ref={opener}
        className={`drawer-open ${buttonClassName}`}
        aria-haspopup="dialog"
        onClick={() => ref.current?.showModal()}
      >
        {buttonLabel}
        {badge && <span className="visually-hidden">, {badge}</span>}
      </button>
      <dialog ref={ref} className={`drawer drawer-${side} ${className}`} aria-labelledby={titleId}>
        <div className="drawer-panel">
          <div className="drawer-head">
            <h2 id={titleId} className="drawer-title">
              {title}
            </h2>
            <button type="button" className="drawer-close" onClick={() => ref.current?.close()}>
              Close<span className="visually-hidden"> {title.toLowerCase()}</span>
            </button>
          </div>
          {children}
        </div>
      </dialog>
    </>
  );
}
