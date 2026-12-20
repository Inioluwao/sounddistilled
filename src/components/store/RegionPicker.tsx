"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { setRegion } from "@/app/(store)/actions";

/** Lets the shopper pick their location; prices then follow that location. */
export function RegionPicker({ regions, current }: { regions: { code: string; name: string }[]; current: string | null }) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  return (
    <form action={setRegion} className="region-picker">
      <input type="hidden" name="back" value={search ? `${pathname}?${search}` : pathname} />
      <label htmlFor="region-select">Prices for</label>
      <select
        id="region-select"
        name="region"
        defaultValue={current ?? ""}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
      >
        <option value="">All of Nigeria</option>
        {regions.map((r) => (
          <option key={r.code} value={r.code}>
            {r.name}
          </option>
        ))}
      </select>
      <noscript>
        <button type="submit" className="btn-small">
          Set
        </button>
      </noscript>
    </form>
  );
}
