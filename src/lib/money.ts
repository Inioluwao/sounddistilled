export const STORE_CURRENCY = process.env.STORE_CURRENCY || "NGN";

/** 15000050 (kobo) -> "₦150,000.50" */
export function formatMoney(minorUnits: number, currency = STORE_CURRENCY): string {
  return new Intl.NumberFormat("en-NG", { style: "currency", currency }).format(minorUnits / 100);
}

/** Value for a price input box: 15000050 -> "150000.50" */
export function toInputAmount(minorUnits: number | null | undefined): string {
  if (minorUnits === null || minorUnits === undefined) return "";
  return (minorUnits / 100).toFixed(2).replace(/\.00$/, "");
}

/**
 * Parse what a person typed ("150,000", "₦150000.50", " 2500 ") into minor units.
 * Returns null for an empty box and NaN for something that isn't a number.
 */
export function parseAmount(input: FormDataEntryValue | null): number | null {
  const text = String(input ?? "").replace(/[₦,\s]/g, "").replace(/^NGN/i, "");
  if (text === "") return null;
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return Number.NaN;
  return Math.round(Number(text) * 100);
}
