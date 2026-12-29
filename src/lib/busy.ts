/**
 * "Something is happening" messages between the page's parts (day 10, Nix 2026-12-29: "add a loading indicator where
 * necessary, with announcements"). SubmitButton and the checkout say when a wait starts and ends; BusyIndicator shows
 * and announces it. Page changes are picked up by BusyIndicator itself.
 */
export const BUSY_EVENT = "sd:busy";
export type BusyDetail = { id: string; text: string | null };

/** text = what is happening ("Adding to your cart"); null = finished. */
export function busy(id: string, text: string | null) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent<BusyDetail>(BUSY_EVENT, { detail: { id, text } }));
}
