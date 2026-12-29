"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { BUSY_EVENT, type BusyDetail } from "@/lib/busy";

/**
 * One loading sign for the whole site: a bar across the top at once, then a small "Loading…" label if the wait lasts.
 * - Page changes: any ordinary link or search/filter form on this site. The pressed link is marked too.
 * - Waits for the server: SubmitButton and the checkout send their own words through busy().
 * - Screen readers: the label sits in a polite status region that is always on the page. It speaks once, only when the
 *   wait passes LABEL_AFTER, and once more after SLOW_AFTER. Next.js itself announces the new page's title on arrival.
 * - Less motion: the bar stands still (globals.css).
 */
const LABEL_AFTER = 350;
const SLOW_AFTER = 10_000;
const GIVE_UP_AFTER = 45_000;
const PAGE = "page";

export function BusyIndicator() {
  return (
    <Suspense fallback={null}>
      <Indicator />
    </Suspense>
  );
}

function Indicator() {
  const here = `${usePathname()}?${useSearchParams().toString()}`;
  const [text, setText] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const waits = useRef(new Map<string, string>());
  const marked = useRef<HTMLElement | null>(null);

  const change = useCallback((id: string, words: string | null) => {
    if (words) waits.current.set(id, words);
    else waits.current.delete(id);
    if (id === PAGE && !words && marked.current) {
      marked.current.removeAttribute("data-loading");
      marked.current = null;
    }
    // A named wait ("Adding to your cart") says more than "Loading page".
    const all = [...waits.current.entries()];
    setText((all.find(([k]) => k !== PAGE) ?? all[0])?.[1] ?? null);
  }, []);

  // The new page is here.
  useEffect(() => change(PAGE, null), [here, change]);

  useEffect(() => {
    const onBusy = (e: Event) => {
      const { id, text } = (e as CustomEvent<BusyDetail>).detail;
      change(id, text);
    };
    const start = (el: HTMLElement | null, words: string) => {
      marked.current?.removeAttribute("data-loading");
      el?.setAttribute("data-loading", "");
      marked.current = el;
      change(PAGE, words);
    };
    // Capture phase: Next's links stop the browser's own navigation before the event gets back up here.
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const to = new URL(a.href, location.href);
      if (to.origin !== location.origin || !/^https?:$/.test(to.protocol)) return;
      // Downloads, photos opened full size, and links to the page we're on don't bring a new page.
      if (/^\/(api|uploads)\//.test(to.pathname) || /\.(jpe?g|png|webp|avif|gif|pdf|csv)$/i.test(to.pathname)) return;
      if (to.pathname === location.pathname && to.search === location.search) return;
      start(a, "Loading page");
    };
    // Search and filters are ordinary "get" forms. Forms that send something use SubmitButton instead.
    const onSubmit = (e: SubmitEvent) => {
      const form = e.target as HTMLFormElement;
      if (form.getAttribute("method")?.toLowerCase() !== "get") return;
      start(e.submitter ?? null, form.getAttribute("role") === "search" ? "Searching" : "Updating the list");
    };
    // Coming back with the browser's Back button can show a page exactly as it was left, loading sign included.
    const onShow = (e: PageTransitionEvent) => e.persisted && change(PAGE, null);
    window.addEventListener(BUSY_EVENT, onBusy);
    window.addEventListener("click", onClick, true);
    window.addEventListener("submit", onSubmit, true);
    window.addEventListener("pageshow", onShow);
    return () => {
      window.removeEventListener(BUSY_EVENT, onBusy);
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("submit", onSubmit, true);
      window.removeEventListener("pageshow", onShow);
    };
  }, [change]);

  useEffect(() => {
    if (!text) {
      setLabel("");
      return;
    }
    const timers = [
      setTimeout(() => setLabel(`${text}…`), LABEL_AFTER),
      setTimeout(() => setLabel("Still working. Your connection may be slow."), SLOW_AFTER),
      setTimeout(() => {
        waits.current.clear();
        change(PAGE, null);
      }, GIVE_UP_AFTER),
    ];
    return () => timers.forEach(clearTimeout);
  }, [text, change]);

  return (
    <div className="busy no-print">
      {text && <div className="busy-bar" aria-hidden="true" />}
      <div role="status" className={label ? "busy-label is-shown" : "busy-label"}>
        {label && (
          <>
            <span className="spinner" aria-hidden="true" />
            {label}
          </>
        )}
      </div>
    </div>
  );
}
