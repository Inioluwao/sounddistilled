import "server-only";
import { db } from "./db";
import { cardPaymentsOn } from "./card-payments";
import { CONTACT } from "./site-content";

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
/** CARD-PAYMENTS-SWITCH: the drafts below mention card payments only while they are on. */
const CARD = cardPaymentsOn();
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

/**
 * Full drafts written for Soundistilled (Nix 2026-12-23: "For the policy pages, you can do them").
 * The admin loads one, reads it, changes anything that doesn't match how the business works, and saves.
 * Numbers of days and the warranty terms are sensible starting points, not the client's own words yet:
 * the client must check them before launch. No [[blanks]] are left, so a draft can be saved as is.
 */
const PHONE = CONTACT.phone;
const EMAIL = CONTACT.email;

export const POLICY_DRAFTS: Record<PolicySlug, string> = {
  delivery: `## Where we deliver
We deliver to every state in Nigeria. You choose your delivery location at checkout, and the delivery fee for that location is shown there. Where no fee is shown, we confirm the cost with you by phone, WhatsApp or email before we send anything, and you can cancel at no charge if it doesn't suit you.

## How long it takes
We prepare most in-stock orders within 1 to 2 working days of payment, or of confirming your bank transfer.
- Lagos: usually 1 to 3 working days after dispatch.
- Other states: usually 3 to 7 working days after dispatch.
Working days are Monday to Friday, not counting public holidays. Large items, sound systems and installations are delivered on a date we agree with you.

## Items we source for you
If you order or ask for an item we don't have in stock, we tell you the expected date before you pay. If that date changes, we let you know and you can choose to wait or get a full refund.

## Collecting your order
You can collect your order from us in Lagos instead of paying for delivery. Call or message us first so we can tell you when it's ready and where to come. Please bring your order number.

## When your order arrives
Please check the items and packaging when they arrive. If anything is missing or damaged, tell us within 48 hours, with photos if you can, by calling ${PHONE} or emailing ${EMAIL}. We will replace the item or put it right.

## Event rentals
Rental equipment is booked by enquiry, not through the shop. Delivery, set-up and collection for rentals are agreed in your rental quote.

## Questions
Call ${PHONE} or email ${EMAIL}, and have your order number ready. You can also follow your order on the Track your order page.`,
  returns: `## Changing your mind
You can return an item within 7 days of delivery if it is unused, in its original packaging, and has all its parts, manuals and accessories. Please contact us before sending anything back. When you change your mind, you pay for the return delivery, and we refund the price of the item once it reaches us and we have checked it.

## Faulty or wrong items
If an item doesn't work, is damaged on arrival, or isn't what you ordered, contact us within 7 days of delivery. We check it, then repair it, replace it, or give you a full refund, and we cover the delivery costs. Faults that appear later are handled under the warranty, below.

## Items we can't take back
- Items made, cut or set up to order for you, such as cables cut to length or custom installations.
- Items you have used, installed or damaged, or that are missing parts or packaging.
- Earphones, in-ear monitors and microphone covers once opened, for hygiene reasons.
- Software, licences and download codes once given to you.
This doesn't affect your right to a repair, replacement or refund for an item that is faulty.

## Warranty
New items from official stock come with the maker's warranty. We help you use it: contact us and we arrange the repair or replacement with the maker or its local agent. Non-official stock (items not bought from the maker's official sellers) has no maker's warranty. We give a 30-day shop warranty against faults on non-official stock, unless the product page says otherwise. Warranties don't cover damage from misuse, power surges, water or wrong connection.

## Refunds
${CARD ? "We refund the same way you paid: to your card or account for Paystack and Flutterwave payments, and to your bank account for bank transfers." : "We refund to the bank account you paid from."} Refunds are made within 7 working days of us approving them. Your bank may take a few more days to show the money.

## Cancelling an order
You can cancel free of charge before we send your order. Contact us as soon as you can. Once it has been sent, the rules above for returns apply.

## How to return an item
Call ${PHONE} or email ${EMAIL} with your order number and what is wrong. We tell you where to send or bring the item.`,
  terms: `## About us
This shop is run by Soundistilled Ventures, Lagos, Nigeria. We sell professional sound equipment and offer acoustic design, live sound, training, maintenance, event rentals and consultancy. You can reach us on ${PHONE} or at ${EMAIL}.

## Using this shop
By placing an order you agree to these terms. Please give correct contact and delivery details, because we use them to deliver your order and to reach you about it.

## Prices
Prices are in Nigerian naira (₦) unless the shop shows another currency, and include any taxes we must charge. Prices can differ by delivery location; the price for your location is shown at checkout. Delivery fees are shown at checkout or confirmed with you before dispatch. If a price on the site is clearly wrong, we tell you before we send anything, and you can choose to pay the correct price or cancel for a full refund.

## Paying
${CARD ? "You can pay by bank transfer to the shop's account, or by card, bank or USSD through Paystack or Flutterwave, where offered at checkout. Card payments are handled by those providers: we never see your card number. Your order is confirmed once your payment is received, or once we have confirmed your bank transfer." : "You can pay by bank transfer to the shop's account. Your order is confirmed once we have confirmed your transfer."} We may cancel an unpaid order after 3 days and put the items back in stock.

## Stock and orders
We try to keep stock levels correct, but an item can sell out after you order. If that happens we tell you and refund you in full, or offer a similar item if you'd like one.

## Official and non-official stock
Each product page shows whether an item is official stock or non-official stock. Non-official stock is genuine equipment bought outside the maker's official sellers. It has no maker's warranty; our own shop warranty applies, as set out in our Returns and refunds page.

## Services, quotes and rentals
Acoustic design, live sound, training, maintenance, consultancy and event rentals are arranged by enquiry. We send you a written quote, and the quote sets out the price, dates, what's included and any deposit. Work starts once you accept the quote.

## Our responsibility
We are responsible for loss or damage you suffer that is a foreseeable result of us breaking these terms. We are not responsible for losses we couldn't foresee, or for loss of business or profit. Nothing in these terms limits your rights under Nigerian consumer protection law, including the Federal Competition and Consumer Protection Act 2018.

## Changes to these terms
We may update these terms. The version on this page when you place your order applies to that order.

## Law
These terms are governed by the laws of the Federal Republic of Nigeria. If we can't settle a problem together, it goes to the courts of Lagos State.`,
  privacy: `## Who we are
Soundistilled Ventures, Lagos, Nigeria, runs this shop and is responsible for the personal details you give us here. Questions about your details: email ${EMAIL} or call ${PHONE}.

## What we collect
- When you order: your name, phone number, email address, delivery address, and what you ordered and paid.
- When you create an account: your email address, a password we store in scrambled form so nobody can read it, and any details you save.
- When you send an enquiry or a review: your name, contact details and your message.
- When you browse: small files called cookies that keep your cart, your delivery location and your sign-in. We don't use advertising cookies.
- Which products you look at, add to your cart or buy, linked only to a random code in a cookie on your device (not to your name, email or phone). We use it to suggest products that go well together, and delete it after 180 days.

## Why we use them
We use your details to take and deliver your order, contact you about your order or enquiry, send the emails you need (such as order confirmations and password resets), prevent fraud, and keep the records Nigerian law asks businesses to keep. We don't sell your details, and we don't send you marketing unless you ask for it.

## Who we share them with
Only with the companies that help us run the shop, and only what they need:
${CARD ? "- Paystack or Flutterwave, to take card and bank payments. We never see or store your card number.\n" : ""}- Our delivery partners, to deliver your order.
- Our hosting, database and email providers, which store and send information for us.
We may also share details where the law requires it.

## How long we keep them
We keep order records for as long as tax and accounting law asks, usually 6 years. We delete enquiries we no longer need after 2 years. You can close your account at any time.

## Your rights
Under the Nigeria Data Protection Act 2023 you can ask to see the details we hold about you, have them corrected or deleted, or object to how we use them. Email ${EMAIL} and we will reply within 30 days. If you're not happy with our answer, you can complain to the Nigeria Data Protection Commission.

## Keeping your details safe
The shop uses a secure connection (https), passwords are stored scrambled, and only our staff can open the admin area.

## Changes
We may update this policy. The date of the latest change is shown on this page.`,
};
