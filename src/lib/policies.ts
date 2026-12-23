import "server-only";
import { db } from "./db";

/**
 * Shop policy pages the admin writes in Admin › Policy pages. A page only appears in the shop
 * (footer, /policies/<slug>, sitemap) once it has text. Paystack and Flutterwave usually ask to see
 * terms, privacy and refund pages on the site before turning on live payments.
 */
export const POLICIES = [
  { slug: "delivery", title: "Delivery and shipping" },
  { slug: "returns", title: "Returns and refunds" },
  { slug: "terms", title: "Terms of sale" },
  { slug: "privacy", title: "Privacy policy" },
] as const;
export type PolicySlug = (typeof POLICIES)[number]["slug"];
export const MAX_POLICY_LENGTH = 20000;
/** Parts of a starting draft still to fill in look like [[this]]; saving is refused while any are left. */
export const PLACEHOLDER = /\[\[[^\]]*\]\]/;

const key = (slug: string) => `policy:${slug}`;
export const isPolicySlug = (s: string): s is PolicySlug => POLICIES.some((p) => p.slug === s);

export async function getPolicies(): Promise<Record<PolicySlug, string>> {
  const rows = await db.setting.findMany({ where: { key: { in: POLICIES.map((p) => key(p.slug)) } } });
  const out = Object.fromEntries(POLICIES.map((p) => [p.slug, ""])) as Record<PolicySlug, string>;
  for (const r of rows) out[r.key.slice(7) as PolicySlug] = r.value;
  return out;
}

export async function savePolicyText(slug: PolicySlug, text: string) {
  const value = text.replace(/\r\n/g, "\n").trim().slice(0, MAX_POLICY_LENGTH);
  if (!value) await db.setting.deleteMany({ where: { key: key(slug) } });
  else await db.setting.upsert({ where: { key: key(slug) }, update: { value }, create: { key: key(slug), value } });
}

/** Policies that have text, for footer links and the sitemap. */
export async function filledPolicies() {
  const all = await getPolicies();
  return POLICIES.filter((p) => all[p.slug].trim());
}

/** Starting drafts the admin can load and edit. Generic wording only; every [[...]] must be filled in. */
export const POLICY_DRAFTS: Record<PolicySlug, string> = {
  delivery: `## Where we deliver
We deliver across Nigeria. Delivery costs depend on your location and are shown at checkout, or confirmed with you before dispatch.

## How long it takes
Orders in [[city]] usually arrive within [[number]] working days. Other states usually take [[number]] working days. Large items and installations are scheduled with you.

## Collecting your order
You can collect from our office at [[address]] once we tell you your order is ready.

## Checking your delivery
Please check items when they arrive and tell us within [[number]] days if anything is missing or damaged.`,
  returns: `## Changing your mind
You can return unused items in their original packaging within [[number]] days of delivery. [[Say who pays for return delivery.]]

## Faulty items
If an item is faulty, contact us within [[number]] days. We will repair, replace or refund it after checking it.

## Items we can't take back
[[List items that can't be returned, for example cables cut to length or special orders.]]

## Refunds
Refunds go back to the way you paid, within [[number]] working days of us receiving the item.

## Non-official stock
[[Say what warranty or returns apply to non-official stock.]]`,
  terms: `## About us
This shop is run by Soundistilled Ventures, [[address]].

## Prices and payment
Prices are shown in the shop's currency and can differ by location. Your order is confirmed once payment is received, or once we confirm a bank transfer.

## Stock
If an item turns out to be unavailable after you order, we will tell you and refund you in full.

## Warranty
[[Describe the warranty for official and non-official stock.]]

## Contact
Questions about an order: call [[phone]] or email [[email]].`,
  privacy: `## What we collect
When you order or contact us we keep your name, phone number, email address and delivery address, and what you ordered.

## Why
We use them to deliver your order, contact you about it, and keep the records the law asks us to keep. We don't sell your details.

## Payments
Card payments are handled by our payment provider. We never see or store your card number.

## Cookies
The shop uses cookies to keep your cart, your location and your sign-in. [[Mention any analytics if you add them.]]

## Your rights
You can ask to see, correct or delete your details by emailing [[email]].`,
};
