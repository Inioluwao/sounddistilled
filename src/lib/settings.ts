import { db } from "./db";

/** Settings the client can change in Admin › Settings, with their defaults. */
export const SETTING_DEFAULTS = {
  /** What the shop calls products sourced outside official stores. Approved by Nix on 2026-12-19; changeable in Admin › Settings. */
  nonOfficialLabel: "Non-official stock",
  officialLabel: "Official",
  /** Currency prices are entered and shown in. Nix (2026-12-19): naira, with an admin toggle. */
  currency: process.env.STORE_CURRENCY || "NGN",
  /** Shop's own bank account, shown to customers who pay by bank transfer. Empty = bank transfer off. */
  bankName: "",
  bankAccountName: "",
  bankAccountNumber: "",
  /** One short line shown across the top of every shop page, e.g. "Free delivery in Lagos this week". Empty = no line. */
  announcement: "",
  /** "yes" lets shoppers write reviews on product pages (shown after approval in Admin › Reviews). On since day 8 (Nix 2026-12-25: "Reviews is alright"). */
  reviewsEnabled: "yes",
  /** Social pages shown in the shop footer. Empty = not shown. Must be https:// addresses. */
  instagramUrl: "",
  facebookUrl: "",
  tiktokUrl: "",
  /** "yes" turns discount codes on: the code box in the cart and Admin > Discounts. Off by default (Nix 2026-12-25). */
  discountsEnabled: "no",
  /** Shop-wide low-stock alert level: an email goes to the shop when a product or option falls to this many or fewer. */
  lowStockDefault: "3",
};

export const SOCIAL_LINKS = [
  { key: "instagramUrl", label: "Instagram" },
  { key: "facebookUrl", label: "Facebook" },
  { key: "tiktokUrl", label: "TikTok" },
] as const;

export type SettingKey = keyof typeof SETTING_DEFAULTS;

/** Currencies the admin can switch between in Settings. */
export const CURRENCIES = [
  { code: "NGN", label: "Naira (₦)" },
  { code: "USD", label: "US dollar ($)" },
] as const;

export async function getSettings(): Promise<Record<SettingKey, string>> {
  const rows = await db.setting.findMany();
  const out = { ...SETTING_DEFAULTS } as Record<SettingKey, string>;
  for (const row of rows) if (row.key in out) out[row.key as SettingKey] = row.value;
  if (!CURRENCIES.some((c) => c.code === out.currency)) out.currency = "NGN";
  return out;
}

/** Fallback low-stock level when Settings has none (dashboard and new-order emails use the Settings value). */
export const LOW_STOCK_AT = 3;

/** The shop's low-stock level from Settings (0 turns the shop default off; products can still set their own). */
export function lowStockDefault(settings: Record<SettingKey, string>) {
  const n = Number.parseInt(settings.lowStockDefault, 10);
  return Number.isInteger(n) && n >= 0 ? n : LOW_STOCK_AT;
}

export const PRODUCT_SOURCES = ["OFFICIAL", "NON_OFFICIAL"] as const;
export type ProductSource = (typeof PRODUCT_SOURCES)[number];

/**
 * Labels used inside the admin portal. Nix asked for the portal to say
 * "Non-official stock (black market)" while the shop shows only the setting.
 */
export function adminSourceLabels(settings: Record<SettingKey, string>) {
  return { official: settings.officialLabel, nonOfficial: `${settings.nonOfficialLabel} (black market)` };
}
