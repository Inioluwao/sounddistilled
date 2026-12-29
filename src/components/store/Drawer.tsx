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
    // Belt and braces for phone screen readers (Nix 2026-12-25: "focus is not trapped in the mobile
    // menu dialog"): showModal() should make the page behind inert, but some screen readers still
    // reach it. So while open, every sibling of the dialog and of each of its ancestors is marked
    // inert (hidden from screen readers and Tab), and Tab / Shift+Tab wrap inside the panel.
    let made: HTMLElement[] = [];
    const lockOutside = () => {
      made = [];
      for (let node: HTMLElement | null = dialog; node && node !== document.body; node = node.parentElement) {
        const parent: HTMLElement | null = node.parentElement;
        if (!parent) break;
        for (const sib of Array.from(parent.children) as HTMLElement[]) {
          if (sib === node || sib.inert || sib.tagName === "SCRIPT") continue;
          sib.inert = true;
          made.push(sib);
        }
      }
    };
    const unlockOutside = () => {
      for (const el of made) el.inert = false;
      made = [];
    };
    const focusables = () =>
      Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null || el === document.activeElement);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || !dialog.open) return;
      const list = focusables();
      if (!list.length) return;
      const first = list[0];
      const last = list[list.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (e.shiftKey && (active === first || !dialog.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !dialog.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };
    // If focus somehow lands outside while open, bring it back.
    const onFocusIn = (e: FocusEvent) => {
      if (dialog.open && !dialog.contains(e.target as Node)) focusables()[0]?.focus();
    };
    const onOpenObserved = new MutationObserver(() => {
      if (dialog.open) {
        lockOutside();
        document.addEventListener("keydown", onKey, true);
        document.addEventListener("focusin", onFocusIn);
      }
    });
    onOpenObserved.observe(dialog, { attributes: true, attributeFilter: ["open"] });
    const onClose = () => {
      unlockOutside();
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("focusin", onFocusIn);
      opener.current?.focus();
    };
    // Following a link inside the panel closes it.
    const onClick = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest("a[href]") && dialog.open) dialog.close();
      // A click on the dim backdrop (the dialog box itself, outside its panel) closes it too.
      if (e.target === dialog) dialog.close();
    };
    // Sending a form from the panel (filters, sign out) closes it, so the loading sign on the page can be seen and heard.
    const onSubmit = () => setTimeout(() => dialog.open && dialog.close());
    dialog.addEventListener("submit", onSubmit);
    dialog.addEventListener("close", onClose);
    dialog.addEventListener("click", onClick);
    // Turning the phone sideways into desktop width: don't leave a modal open.
    const wide = window.matchMedia("(min-width: 821px)");
    const onWide = () => wide.matches && dialog.open && dialog.close();
    wide.addEventListener("change", onWide);
    return () => {
      dialog.removeEventListener("submit", onSubmit);
      dialog.removeEventListener("close", onClose);
      dialog.removeEventListener("click", onClick);
      wide.removeEventListener("change", onWide);
      onOpenObserved.disconnect();
      unlockOutside();
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("focusin", onFocusIn);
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
      <dialog ref={ref} className={`drawer drawer-${side} ${className}`} aria-labelledby={titleId} aria-modal="true">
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
