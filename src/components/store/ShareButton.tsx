"use client";

import { Icon } from "@/components/Icon";

import { useEffect, useId, useRef, useState } from "react";

/**
 * One Share button (Nix 2026-12-25). Phones with a share sheet get it straight away (WhatsApp,
 * Instagram, messages... whatever the phone offers). Elsewhere a small menu offers WhatsApp,
 * Facebook, X, email and Copy link. Esc closes the menu and focus returns to the button.
 */
export function ShareButton({ url, title }: { url: string; title: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const menuId = useId();
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    const onDown = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [open]);

  async function onShare() {
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
    // Touch devices with a share sheet: use it. Desktop share sheets are clumsy, so they get the menu.
    if (nav.share && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await nav.share({ title, url });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    setOpen((o) => !o);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const t = document.createElement("textarea");
      t.value = url;
      document.body.appendChild(t);
      t.select();
      document.execCommand("copy");
      t.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  const text = encodeURIComponent(`${title}: ${url}`);
  const u = encodeURIComponent(url);
  return (
    <div className="share" ref={wrap}>
      <button type="button" className="btn" ref={button} aria-expanded={open} aria-controls={menuId} onClick={onShare}>
        <Icon name="share" />
        Share
      </button>
      <div id={menuId} className="share-menu" hidden={!open}>
        <ul>
          <li>
            <a href={`https://wa.me/?text=${text}`} rel="noopener" target="_blank">
              WhatsApp<span className="visually-hidden"> (opens in a new tab)</span>
            </a>
          </li>
          <li>
            <a href={`https://www.facebook.com/sharer/sharer.php?u=${u}`} rel="noopener" target="_blank">
              Facebook<span className="visually-hidden"> (opens in a new tab)</span>
            </a>
          </li>
          <li>
            <a href={`https://x.com/intent/post?text=${text}`} rel="noopener" target="_blank">
              X (Twitter)<span className="visually-hidden"> (opens in a new tab)</span>
            </a>
          </li>
          <li>
            <a href={`mailto:?subject=${encodeURIComponent(title)}&body=${text}`}>Email</a>
          </li>
          <li>
            <button type="button" onClick={copy}>
              Copy link
            </button>
          </li>
        </ul>
        <p role="status" className="share-status">
          {copied ? "Link copied." : ""}
        </p>
      </div>
    </div>
  );
}
