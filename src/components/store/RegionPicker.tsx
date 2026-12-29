"use client";

import { SubmitButton } from "@/components/SubmitButton";
import { usePathname, useSearchParams } from "next/navigation";
import { setRegion } from "@/app/(store)/actions";

/** Lets the shopper pick their location; prices then follow that location. */
export function RegionPicker({
  regions,
  current,
  label = "Prices for",
  emptyLabel = "All of Nigeria",
  className = "region-picker",
}: {
  regions: { code: string; name: string }[];
  current: string | null;
  label?: string;
  emptyLabel?: string;
  className?: string;
}) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  return (
    <form action={setRegion} className={className}>
      <input type="hidden" name="back" value={search ? `${pathname}?${search}` : pathname} />
      <label htmlFor="region-select">{label}</label>
      <select
        id="region-select"
        name="region"
        defaultValue={current ?? ""}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
      >
        <option value="">{emptyLabel}</option>
        {regions.map((r) => (
          <option key={r.code} value={r.code}>
            {r.name}
          </option>
        ))}
      </select>
      <noscript>
        <SubmitButton className="btn btn-small">
          Update prices
        </SubmitButton>
      </noscript>
    </form>
  );
}
