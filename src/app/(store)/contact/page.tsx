import { db } from "@/lib/db";
import { CONTACT } from "@/lib/site-content";
import { PUBLISHED } from "@/lib/storefront";
import { EnquiryForm } from "../services/EnquiryForm";

export const metadata = { title: "Contact us", description: "Call, WhatsApp or message Soundistilled Ventures about equipment, installations and event sound." };

export default async function ContactPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // "Ask when it's back" on a sold-out product opens this page with ?product=<slug>.
  const slug = (await searchParams).product;
  const product = typeof slug === "string" && slug ? await db.product.findFirst({ where: { ...PUBLISHED, slug }, select: { name: true, sku: true } }) : null;
  const initialMessage = product ? `Please let me know when ${product.name}${product.sku ? ` (${product.sku})` : ""} is back in stock.` : undefined;
  const whatsapp = CONTACT.phone.replace(/[^\d]/g, "");
  return (
    <>
      <div className="store-page-head">
        <h1>Contact us</h1>
        <p>Ask about a product, a quote, an installation or an event. We usually reply within one working day.</p>
      </div>
      <div className="cart">
        <EnquiryForm service="general" initialMessage={initialMessage} />
        <aside className="cart-summary" aria-labelledby="reach-heading">
          <h2 id="reach-heading">Other ways to reach us</h2>
          <dl>
            <dt>Phone</dt>
            <dd>
              <a href={`tel:${CONTACT.phone.replace(/\s/g, "")}`}>{CONTACT.phone}</a>
            </dd>
            <dt>WhatsApp</dt>
            <dd>
              <a href={`https://wa.me/${whatsapp}`} rel="noopener">
                Chat on WhatsApp
              </a>
            </dd>
            <dt>Email</dt>
            <dd>
              <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
            </dd>
            <dt>Location</dt>
            <dd>{CONTACT.address}</dd>
          </dl>
        </aside>
      </div>
    </>
  );
}
