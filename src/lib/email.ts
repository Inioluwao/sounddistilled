import "server-only";
import { db } from "./db";
import { formatMoney } from "./money";
import { LOW_STOCK_AT } from "./settings";
import { orderLabel, PAYMENT_METHODS, type PaymentMethod } from "./payments";
import { CONTACT, SERVICES } from "./site-content";
import { absoluteUrl } from "./site-url";

/**
 * Order and enquiry emails, sent with Resend (Nix, 2026-12-20: "Set up for Resend").
 * Emails are OFF until RESEND_API_KEY is set in Vercel; nothing else in the store depends on them.
 *   RESEND_API_KEY     key from resend.com (API Keys)
 *   EMAIL_FROM         sender, e.g. "Soundistilled <orders@soundistilled.com>" (domain verified in Resend).
 *                      Until a domain is verified, Resend only allows "onboarding@resend.dev".
 *   SHOP_NOTIFY_EMAIL  where the shop is told about new orders and enquiries (defaults to the contact email).
 * A failed email never breaks an order: errors are logged and ignored.
 */
export const emailEnabled = () => Boolean(process.env.RESEND_API_KEY);

const from = () => process.env.EMAIL_FROM?.trim() || "Soundistilled <onboarding@resend.dev>";
const shopInbox = () => process.env.SHOP_NOTIFY_EMAIL?.trim() || CONTACT.email;

type Mail = { to: string; subject: string; text: string; html: string; replyTo?: string };

export async function sendEmail(mail: Mail): Promise<boolean> {
  if (!emailEnabled()) return false;
  // Orders taken by phone in the admin may have no email address.
  if (!mail.to.trim()) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: from(), to: [mail.to], subject: mail.subject, text: mail.text, html: mail.html, reply_to: mail.replyTo || undefined }),
    });
    if (!res.ok) console.error("Email not sent:", res.status, (await res.text()).slice(0, 300));
    return res.ok;
  } catch (e) {
    console.error("Email not sent:", e);
    return false;
  }
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Plain lines -> a simple, readable HTML email. Lines starting with "- " become list items. */
function layout(heading: string, lines: string[], button?: { label: string; url: string }) {
  const body: string[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) body.push(`<ul style="padding-left:20px;margin:0 0 16px">${list.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>`);
    list = [];
  };
  for (const line of lines) {
    if (line.startsWith("- ")) list.push(line.slice(2));
    else {
      flush();
      if (line) body.push(`<p style="margin:0 0 16px">${esc(line)}</p>`);
    }
  }
  flush();
  const cta = button
    ? `<p style="margin:24px 0"><a href="${esc(button.url)}" style="background:#9400d3;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none;display:inline-block">${esc(button.label)}</a></p>`
    : "";
  const html = `<!doctype html><html lang="en"><body style="margin:0;background:#f4f4f6;font-family:Arial,Helvetica,sans-serif;color:#1a1a1a;line-height:1.5">
<div style="max-width:560px;margin:0 auto;padding:24px">
<div style="background:#00162a;color:#fff;padding:16px 20px;border-radius:8px 8px 0 0;font-size:18px;font-weight:bold">Soundistilled</div>
<div style="background:#fff;padding:24px 20px;border-radius:0 0 8px 8px">
<h1 style="font-size:20px;margin:0 0 16px">${esc(heading)}</h1>${body.join("")}${cta}
<p style="margin:24px 0 0;font-size:13px;color:#555">Soundistilled Ventures · ${esc(CONTACT.address)} · ${esc(CONTACT.phone)}</p>
</div></div></body></html>`;
  const text = [heading, "", ...lines, ...(button ? ["", `${button.label}: ${button.url}`] : []), "", `Soundistilled Ventures · ${CONTACT.phone}`].join("\n");
  return { html, text };
}

type OrderForEmail = {
  id: string;
  number: number;
  accessToken: string;
  customerName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  regionName: string | null;
  notes: string | null;
  paymentMethod: string;
  currency: string;
  subtotal: number;
  deliveryFee: number;
  deliveryConfirmed: boolean;
  discount: number;
  discountCode: string | null;
  total: number;
  items: { name: string; quantity: number; lineTotal: number; productId?: string | null }[];
};

const orderLink = (o: OrderForEmail) => absoluteUrl(`/shop/order/${o.id}?t=${o.accessToken}`);
const itemLines = (o: OrderForEmail) => o.items.map((i) => `- ${i.quantity} × ${i.name}: ${formatMoney(i.lineTotal, o.currency)}`);
const methodName = (m: string) => PAYMENT_METHODS[m as PaymentMethod] ?? m;

/** For the shop's new-order note: items from this order that are now sold out or running low. */
async function stockWarnings(o: OrderForEmail): Promise<string[]> {
  const ids = (o.items ?? []).map((i) => i.productId).filter((id): id is string => Boolean(id));
  if (!ids.length) return [];
  const low = await db.product
    .findMany({ where: { id: { in: ids }, stock: { lte: LOW_STOCK_AT } }, select: { name: true, stock: true }, orderBy: { stock: "asc" } })
    .catch(() => []);
  if (!low.length) return [];
  return [`Stock to reorder: ${low.map((p) => `${p.name} (${p.stock === 0 ? "sold out" : `${p.stock} left`})`).join(", ")}.`];
}

/** Customer's confirmation + a note to the shop, right after an order is placed. */
export async function sendOrderPlacedEmails(o: OrderForEmail) {
  const label = orderLabel(o.number);
  const money = (n: number) => formatMoney(n, o.currency);
  const customer = layout(
    `Thank you for your order ${label}`,
    [
      `Hello ${o.customerName},`,
      "We've received your order:",
      ...itemLines(o),
      ...(o.discount > 0 ? [`Discount${o.discountCode ? ` (${o.discountCode})` : ""}: −${money(o.discount)}.`] : []),
      o.deliveryConfirmed
        ? `Subtotal: ${money(o.subtotal)}. Delivery: ${o.deliveryFee === 0 ? "free" : money(o.deliveryFee)}. Total: ${money(o.total)}.`
        : `Total before delivery: ${money(o.total)}. We'll confirm the delivery fee with you.`,
      `Payment: ${methodName(o.paymentMethod)}.`,
      o.paymentMethod === "BANK_TRANSFER"
        ? `The bank details are on your order page. Please use ${label} as the payment reference.`
        : "If you didn't finish paying, you can do so from your order page.",
      "You can check your order at any time from the link below.",
    ],
    { label: "View your order", url: orderLink(o) },
  );
  const shop = layout(`New order ${label}`, [
    `${o.customerName} · ${o.phone} · ${o.email}`,
    `Deliver to: ${o.address}, ${o.city}${o.regionName ? ` (${o.regionName})` : ""}`,
    ...itemLines(o),
    `Total: ${money(o.total)}${o.deliveryConfirmed ? "" : " (delivery fee to be confirmed)"} · Payment: ${methodName(o.paymentMethod)}`,
    ...(o.notes ? [`Customer note: ${o.notes}`] : []),
    ...(await stockWarnings(o)),
  ], { label: "Open in admin", url: absoluteUrl(`/admin/orders/${o.id}`) });
  await Promise.all([
    sendEmail({ to: o.email, subject: `Your Soundistilled order ${label}`, ...customer, replyTo: CONTACT.email }),
    sendEmail({ to: shopInbox(), subject: `New order ${label} from ${o.customerName}`, ...shop, replyTo: o.email }),
  ]);
}

export async function sendPaymentReceivedEmail(o: OrderForEmail) {
  const label = orderLabel(o.number);
  const mail = layout(
    `Payment received for ${label}`,
    [`Hello ${o.customerName},`, `We've received your payment of ${formatMoney(o.total, o.currency)}. We're preparing your order and will contact you about delivery.`],
    { label: "View your order", url: orderLink(o) },
  );
  await sendEmail({ to: o.email, subject: `Payment received: ${label}`, ...mail, replyTo: CONTACT.email });
}

const STATUS_NEWS: Record<string, string> = {
  SHIPPED: "Your order is on its way.",
  DELIVERED: "Your order has been delivered. Thank you for shopping with us.",
  CANCELLED: "Your order has been cancelled. If you didn't expect this, please contact us.",
};

/** Sent when the shop moves an order to shipped, delivered or cancelled. */
export async function sendStatusEmail(o: OrderForEmail, status: string) {
  const news = STATUS_NEWS[status];
  if (!news) return;
  const label = orderLabel(o.number);
  const mail = layout(`Update on your order ${label}`, [`Hello ${o.customerName},`, news], { label: "View your order", url: orderLink(o) });
  await sendEmail({ to: o.email, subject: `Order ${label}: ${news.split(".")[0].replace(/^Your order /, "")}`, ...mail, replyTo: CONTACT.email });
}

export async function sendEnquiryEmails(e: { service: string; name: string; email: string | null; phone: string; eventDate: string | null; location: string | null; message: string }) {
  const service = SERVICES.find((s) => s.slug === e.service)?.name ?? (e.service === "general" ? "a general question" : e.service);
  const shop = layout(`New enquiry: ${service}`, [
    `${e.name} · ${e.phone}${e.email ? ` · ${e.email}` : ""}`,
    ...(e.eventDate ? [`Event date: ${e.eventDate}`] : []),
    ...(e.location ? [`Location: ${e.location}`] : []),
    e.message,
  ], { label: "Open enquiries", url: absoluteUrl("/admin/enquiries") });
  const jobs = [sendEmail({ to: shopInbox(), subject: `New ${service} enquiry from ${e.name}`, ...shop, replyTo: e.email ?? undefined })];
  if (e.email) {
    const customer = layout("We've received your enquiry", [`Hello ${e.name},`, `Thank you for asking about ${service}. We'll get back to you soon, usually within one working day.`, `If it's urgent, call us on ${CONTACT.phone}.`]);
    jobs.push(sendEmail({ to: e.email, subject: "Your Soundistilled enquiry", ...customer, replyTo: CONTACT.email }));
  }
  await Promise.all(jobs);
}

export async function sendPasswordResetEmail(c: { name: string; email: string }, token: string) {
  const mail = layout(
    "Set a new password",
    [`Hello ${c.name},`, "Someone asked to reset the password for your Soundistilled account. The link below works for one hour.", "If it wasn't you, you can ignore this email."],
    { label: "Set a new password", url: absoluteUrl(`/account/reset?token=${encodeURIComponent(token)}`) },
  );
  await sendEmail({ to: c.email, subject: "Reset your Soundistilled password", ...mail, replyTo: CONTACT.email });
}

/** Low-stock alert to the shop inbox (Nix 2026-12-25, approved idea 5). One email per check, listing every item that just ran low. */
export async function sendLowStockEmail(items: { name: string; stock: number; level: number; productId: string }[]) {
  if (!items.length) return false;
  const mail = layout(
    items.length === 1 ? `Running low: ${items[0].name}` : `${items.length} items are running low`,
    [
      "These items have reached their low stock level. You may want to reorder:",
      ...items.map((i) => `- ${i.name}: ${i.stock === 0 ? "sold out" : `${i.stock} left`} (alert at ${i.level})`),
      "You'll get one email each time an item runs low. It resets when you restock above the level.",
    ],
    { label: "Open products in admin", url: absoluteUrl(items.length === 1 ? `/admin/products/${items[0].productId}` : "/admin") },
  );
  return sendEmail({ to: shopInbox(), subject: items.length === 1 ? `Running low: ${items[0].name}` : `${items.length} items are running low`, ...mail });
}
