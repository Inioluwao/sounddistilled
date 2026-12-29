import "server-only";
import { BANK_DETAILS_EDITOR_EMAIL } from "./bank-details";
import { db } from "./db";
import { cardPaymentsOn } from "./card-payments";
import { getSettings } from "./settings";
import { filledPolicies, POLICIES } from "./policies";
import { usesVercelBlob } from "./storage";
import { storedNewHome, siteIsOff } from "./site-switch";

export type Check = {
  id: string;
  title: string;
  ok: boolean;
  /** Not required to open the shop, but worth doing. */
  optional?: boolean;
  /** What it shows now, in plain words. Never a secret's value. */
  status: string;
  /** What to do when it isn't done. */
  fix: string;
  /** Admin page that fixes it, when there is one. */
  href?: string;
};

const set = (name: string) => Boolean(process.env[name]?.trim());

/** Everything that has to be in place before the store goes live. Reads only; never shows secret values. */
export async function launchChecks(): Promise<Check[]> {
  const [policies, settings, published, noPhoto, noPrice, noCategory, regions, regionsWithFee] = await Promise.all([
    filledPolicies(),
    getSettings(),
    db.product.count({ where: { status: "PUBLISHED" } }),
    db.product.count({ where: { status: "PUBLISHED", images: { none: {} } } }),
    db.product.count({ where: { status: "PUBLISHED", price: { lte: 0 } } }),
    db.product.count({ where: { status: "PUBLISHED", categories: { none: {} } } }),
    db.region.count({ where: { active: true } }),
    db.region.count({ where: { active: true, deliveryFee: { not: null } } }),
  ]);
  const onVercel = Boolean(process.env.VERCEL);
  const siteOff = await siteIsOff();
  const newHome = await storedNewHome();
  // CARD-PAYMENTS-SWITCH: nothing here mentions card payments while they are off.
  const card = cardPaymentsOn();
  const methods = [
    settings.bankAccountNumber.trim() ? "bank transfer" : null,
    card && set("PAYSTACK_SECRET_KEY") ? "Paystack" : null,
    card && set("FLUTTERWAVE_SECRET_KEY") ? "Flutterwave" : null,
  ].filter(Boolean) as string[];
  const secret = process.env.SESSION_SECRET?.trim() ?? "";
  const from = process.env.EMAIL_FROM?.trim() ?? "";
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase() ?? "";

  return [
    {
      id: "products",
      title: "Products are published",
      ok: published > 0,
      status: published === 1 ? "1 product is published." : `${published} products are published.`,
      fix: "Add products and set them to Published, or import them from a spreadsheet.",
      href: "/admin/products",
    },
    {
      id: "product-gaps",
      title: "Published products have a photo, a price and a category",
      ok: published > 0 && noPhoto + noPrice + noCategory === 0,
      status:
        published === 0
          ? "No published products yet."
          : noPhoto + noPrice + noCategory === 0
            ? "All published products have them."
            : [noPhoto && `${noPhoto} without a photo`, noPrice && `${noPrice} without a price`, noCategory && `${noCategory} without a category`]
                .filter(Boolean)
                .join(", ") + ".",
      fix: "Open Products, filter by Published, and fill in what's missing.",
      href: "/admin/products?status=PUBLISHED",
    },
    {
      id: "payments",
      title: "At least one way to pay",
      ok: methods.length > 0,
      status: methods.length ? `Checkout offers ${methods.join(", ")}.` : "Checkout has no way to pay yet.",
      fix: `Sign in as ${BANK_DETAILS_EDITOR_EMAIL} and add the shop's bank details in Settings${card ? ", or add PAYSTACK_SECRET_KEY / FLUTTERWAVE_SECRET_KEY in Vercel and redeploy" : ""}.`,
      href: "/admin/settings",
    },
    ...(card
      ? [
          {
            id: "webhooks",
            title: "Card payments are confirmed automatically",
            optional: true,
            ok: !set("FLUTTERWAVE_SECRET_KEY") || set("FLUTTERWAVE_WEBHOOK_HASH"),
            status:
              set("FLUTTERWAVE_SECRET_KEY") && !set("FLUTTERWAVE_WEBHOOK_HASH")
                ? "Flutterwave is on but FLUTTERWAVE_WEBHOOK_HASH is missing, so payments only confirm when the customer returns to the shop."
                : "Nothing missing. Remember to give Paystack and Flutterwave the webhook addresses listed in README.",
            fix: "Set a secret hash in Flutterwave's webhook settings and add the same value as FLUTTERWAVE_WEBHOOK_HASH in Vercel.",
          },
        ]
      : []),
    {
      id: "policies",
      title: "Delivery, returns, terms and privacy pages are written",
      optional: true,
      ok: policies.length === POLICIES.length,
      status: `${policies.length} of ${POLICIES.length} pages are written.`,
      fix: "Open each one in Policy pages, press Load the full draft, have the client check it (especially the days and the warranty), then save.",
      href: "/admin/policies",
    },
    {
      id: "site-on",
      title: "The public site is switched on",
      ok: !siteOff,
      status: siteOff ? "The site is off: shop pages show 404 and only you can sign in." : "The site is on.",
      fix: "Turn it back on under My account.",
      href: "/admin/account",
    },
    {
      id: "photos",
      title: "Photos are kept in Vercel Blob",
      ok: usesVercelBlob() || !onVercel,
      status: usesVercelBlob() ? "Photos go to Vercel Blob." : onVercel ? "Photos are saved on the server disk, which Vercel wipes." : "Photos are saved on this computer (fine for testing).",
      fix: "Connect a public Blob store to the Vercel project and redeploy.",
    },
    {
      id: "session",
      title: "Sign-in secret is set",
      ok: secret.length >= 32,
      status: secret.length >= 32 ? "SESSION_SECRET is set." : secret ? "SESSION_SECRET is shorter than 32 characters." : "SESSION_SECRET is missing.",
      fix: "Add a long random SESSION_SECRET in Vercel (README shows how to make one) and redeploy. Everyone will need to sign in again.",
    },
    {
      id: "owner",
      title: "Owner account uses a real email",
      ok: Boolean(adminEmail) && adminEmail !== "admin@example.com",
      status: adminEmail && adminEmail !== "admin@example.com" ? "ADMIN_EMAIL is set." : "ADMIN_EMAIL is still the example address.",
      fix: "Set ADMIN_EMAIL to your own email in Vercel and redeploy.",
    },
    {
      id: "emails",
      title: "Order emails are on",
      optional: true,
      ok: set("RESEND_API_KEY") && !from.includes("onboarding@resend.dev"),
      status: !set("RESEND_API_KEY")
        ? "Emails are off: no RESEND_API_KEY."
        : from.includes("onboarding@resend.dev") || !from
          ? "Emails are on, but the sender is Resend's test address, which only reaches your own Resend inbox."
          : "Emails are on.",
      fix: "Add RESEND_API_KEY in Vercel. Once the shop's domain is verified in Resend, set EMAIL_FROM to an address on it.",
    },
    {
      id: "domain",
      title: "Shop address (domain) is set",
      ok: set("SITE_URL"),
      status: set("SITE_URL") ? "SITE_URL is set." : "No SITE_URL yet, so links in emails and search results use the Vercel address.",
      fix: "Connect the domain in Vercel, then set SITE_URL to it (for example https://www.example.com) and redeploy.",
    },
    {
      id: "delivery",
      title: "Delivery fees are set",
      optional: true,
      ok: regions > 0 && regionsWithFee === regions,
      status: `${regionsWithFee} of ${regions} locations have a delivery fee. The rest show "to be confirmed" at checkout.`,
      fix: "Fill in the fee boxes on Locations (0 means free delivery).",
      href: "/admin/regions",
    },
    {
      id: "home",
      title: "New store home page is switched on",
      ok: newHome,
      status: newHome ? "The front page is the new store." : "The front page is the old site. The new one is at /home.",
      fix: "Use the switch at the top of this page (no redeploy needed).",
    },
  ];
}
