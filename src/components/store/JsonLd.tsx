import { CONTACT, SERVICES } from "@/lib/site-content";
import { absoluteUrl } from "@/lib/site-url";

/** Structured data for search engines. "<" is escaped so text can never close the script tag. */
export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

/** The business itself, for Google's business panel and local results. */
export function businessJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Store",
    name: "Soundistilled Ventures",
    url: absoluteUrl("/"),
    logo: absoluteUrl("/logo.jpeg"),
    image: absoluteUrl("/logo.jpeg"),
    telephone: CONTACT.phone,
    email: CONTACT.email,
    address: { "@type": "PostalAddress", addressLocality: "Lagos", addressCountry: "NG" },
    areaServed: "NG",
    makesOffer: SERVICES.map((s) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name: s.name } })),
  };
}

/** Breadcrumb trail as search engines read it. */
export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: absoluteUrl(it.path) })),
  };
}
