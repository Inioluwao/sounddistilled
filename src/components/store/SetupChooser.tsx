"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Icon, type IconName } from "@/components/Icon";

export type ChooserPanel = {
  id: string;
  label: string;
  icon: IconName;
  lead: string;
  services: { slug: string; name: string; summary: string }[];
  categories: { slug: string; name: string }[];
};

/**
 * "Who are you setting up for?" on the home page: tabs that point each kind of customer to the
 * services and shop categories that fit them. Keyboard: arrows, Home and End move between tabs (ARIA tabs pattern).
 */
export function SetupChooser({ panels }: { panels: ChooserPanel[] }) {
  const [active, setActive] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKey(e: React.KeyboardEvent, i: number) {
    let next = i;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (i + 1) % panels.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (i - 1 + panels.length) % panels.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = panels.length - 1;
    else return;
    e.preventDefault();
    setActive(next);
    tabs.current[next]?.focus();
  }

  return (
    <div className="chooser">
      <div role="tablist" aria-labelledby="chooser-heading" className="chooser-tabs">
        {panels.map((p, i) => (
          <button
            key={p.id}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`chooser-tab-${p.id}`}
            aria-selected={i === active}
            aria-controls={`chooser-panel-${p.id}`}
            tabIndex={i === active ? 0 : -1}
            onClick={() => setActive(i)}
            onKeyDown={(e) => onKey(e, i)}
            className="chooser-tab"
          >
            <Icon name={p.icon} />
            {p.label}
            {i === active && <Icon name="check" className="chooser-tick" />}
          </button>
        ))}
      </div>
      {panels.map((p, i) => (
        <div
          key={p.id}
          role="tabpanel"
          id={`chooser-panel-${p.id}`}
          aria-labelledby={`chooser-tab-${p.id}`}
          hidden={i !== active}
          tabIndex={0}
          className="chooser-panel"
        >
          <p className="chooser-lead">{p.lead}</p>
          <div className="chooser-cols">
            <div>
              <h3>Services that help</h3>
              <ul className="chooser-services">
                {p.services.map((s) => (
                  <li key={s.slug}>
                    <Link href={`/services/${s.slug}`}>
                      <span className="chooser-service-name">{s.name}</span>
                      <span className="chooser-service-summary">{s.summary}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            {p.categories.length > 0 && (
              <div>
                <h3>Equipment to look at</h3>
                <ul className="chooser-cats">
                  {p.categories.map((c) => (
                    <li key={c.slug}>
                      <Link href={`/shop/category/${c.slug}`}>
                        {c.name}
                        <Icon name="arrow" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
