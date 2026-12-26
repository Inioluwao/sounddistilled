import { Icon } from "@/components/Icon";
import { loadCart } from "@/lib/cart";
import { db } from "@/lib/db";
import { CONTACT } from "@/lib/site-content";
import { PUBLISHED, getShopperRegion } from "@/lib/storefront";
import { EnquiryForm } from "../services/EnquiryForm";
import { businessJsonLd, JsonLd } from "@/components/store/JsonLd";

export const metadata = { title: "Contact us", description: "Call, WhatsApp or message Soundistilled Ventures about equipment, installations and event sound." };

export default async function ContactPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // "Ask when it's back" on a sold-out product opens this page with ?product=<slug>.
  const params = await searchParams;
  const slug = params.product;
  const product = typeof slug === "string" && slug ? await db.product.findFirst({ where: { ...PUBLISHED, slug }, select: { name: true, sku: true } }) : null;
  let initialMessage = product ? `Please let me know when ${product.name}${product.sku ? ` (${product.sku})` : ""} is back in stock.` : undefined;
  // "Ask for a quote" in the cart opens this page with ?quote=cart: the message lists what's in the cart.
  const quote = params.quote === "cart";
  if (quote) {
    const region = await getShopperRegion();
    const cart = await loadCart(region?.id ?? null);
    if (cart.lines.length) {
      const items = cart.lines.map((l) => `- ${l.quantity} x ${l.name}${l.sku ? ` (${l.sku})` : ""}`).join("\n");
      initialMessage = `Please send me a quote for:\n${items}\n\nDelivery to: ${region?.name ?? ""}\n`;
    }
  }
  const whatsapp = CONTACT.phone.replace(/[^\d]/g, "");
  return (
    <>
      <JsonLd data={businessJsonLd()} />
      <div className="store-page-head">
        <h1>{quote ? "Ask for a quote" : "Contact us"}</h1>
        <p>
          {quote
            ? "Buying in bulk, for a venue or a project? Send us your list and we'll reply with a price, usually within one working day."
            : "Ask about a product, a quote, an installation or an event. We usually reply within one working day."}
        </p>
      </div>
      <div className="cart">
        <EnquiryForm service="general" initialMessage={initialMessage} />
        <aside className="cart-summary" aria-labelledby="reach-heading">
          <h2 id="reach-heading">Other ways to reach us</h2>
          <dl>
            <dt>Phone</dt>
            <dd>
              <a href={`tel:${CONTACT.phone.replace(/\s/g, "")}`} className="icon-link">
                <Icon name="phone" />
                {CONTACT.phone}
              </a>
            </dd>
            <dt>WhatsApp</dt>
            <dd>
              <a href={`https://wa.me/${whatsapp}`} rel="noopener" className="icon-link">
                <Icon name="whatsapp" />
                Chat on WhatsApp
              </a>
            </dd>
            <dt>Email</dt>
            <dd>
              <a href={`mailto:${CONTACT.email}`} className="icon-link">
                <Icon name="mail" />
                {CONTACT.email}
              </a>
            </dd>
            <dt>Location</dt>
            <dd>{CONTACT.address}</dd>
          </dl>
        </aside>
      </div>
    </>
  );
}
