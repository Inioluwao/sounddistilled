import { CONTACT } from "@/lib/site-content";
import { EnquiryForm } from "../services/EnquiryForm";

export const metadata = { title: "Contact us", description: "Call, WhatsApp or message Soundistilled Ventures about equipment, installations and event sound." };

export default function ContactPage() {
  const whatsapp = CONTACT.phone.replace(/[^\d]/g, "");
  return (
    <>
      <div className="store-page-head">
        <h1>Contact us</h1>
        <p>Ask about a product, a quote, an installation or an event. We usually reply within one working day.</p>
      </div>
      <div className="cart">
        <EnquiryForm service="general" />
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
