import Link from "next/link";
import { Icon, type IconName } from "@/components/Icon";
import { ProductCard } from "@/components/store/ProductCard";
import { SetupChooser, type ChooserPanel } from "@/components/store/SetupChooser";
import { HeroScene } from "@/components/store/HeroScene";
import { getCategoryList } from "@/lib/categories";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { CONTACT, SERVICES } from "@/lib/site-content";
import { cardSelect, getShopperRegion, PUBLISHED } from "@/lib/storefront";
import { businessJsonLd, JsonLd } from "@/components/store/JsonLd";

/**
 * New home page, redesigned on day 8 (Nix 2026-12-26: "you are allowed to completely redesign the homepage").
 * Idea: the page reads like a signal chain, from the client's tagline to plan, supply and run, then a chooser
 * that sends each kind of customer to the services and equipment that fit. Only the client's real services,
 * tagline and contact details are used: no made-up numbers, clients or reviews.
 * It lives at /home until launch; "/" switches to it from the Launch checklist (or USE_NEW_HOME_PAGE=true),
 * and Vercel preview builds always show it so it can be reviewed.
 */
export const metadata = { title: { absolute: "Soundistilled | Professional sound equipment and services" } };

const CATEGORY_ICONS: Record<string, IconName> = {
  speakers: "speaker",
  amplifiers: "sliders",
  "processors-and-mixers": "sliders",
  microphones: "mic",
  instruments: "speaker",
  "conference-systems": "chat",
};

const SERVICE_ICONS: Record<string, IconName> = {
  "equipment-sales": "cart",
  "acoustic-design": "room",
  "live-sound": "speaker",
  "training-maintenance": "wrench",
  "event-rentals": "calendar",
  consultancy: "chat",
};

/** Who the chooser speaks to. Service slugs come from SERVICES; category slugs are skipped if the shop renames them. */
const AUDIENCES: { id: string; label: string; icon: IconName; lead: string; services: string[]; categories: string[] }[] = [
  {
    id: "church",
    label: "Church",
    icon: "room",
    lead: "Clear speech for every seat, and a system your sound team is confident running.",
    services: ["acoustic-design", "equipment-sales", "training-maintenance"],
    categories: ["speakers", "microphones", "processors-and-mixers"],
  },
  {
    id: "event",
    label: "Event or concert",
    icon: "calendar",
    lead: "From a wedding to an outdoor concert: equipment, setup and an engineer on the day.",
    services: ["live-sound", "event-rentals"],
    categories: ["speakers", "amplifiers", "microphones"],
  },
  {
    id: "hall",
    label: "Hall, school or office",
    icon: "chat",
    lead: "Rooms where every word carries, for meetings, classes and conferences.",
    services: ["acoustic-design", "consultancy"],
    categories: ["conference-systems", "speakers", "microphones"],
  },
  {
    id: "studio",
    label: "Studio or band",
    icon: "mic",
    lead: "The right gear for your sound and your budget, chosen with you.",
    services: ["consultancy", "equipment-sales"],
    categories: ["instruments", "microphones", "processors-and-mixers"],
  },
];

const CHAIN = [
  { step: "Plan", text: "We look at your space, your audience and your budget.", services: ["consultancy", "acoustic-design"] },
  { step: "Supply", text: "Buy or rent the equipment that fits, delivered across Nigeria.", services: ["equipment-sales", "event-rentals"] },
  { step: "Run", text: "Our engineers run the sound, train your team and keep it working.", services: ["live-sound", "training-maintenance"] },
];

export default async function HomePage() {
  const region = await getShopperRegion();
  const [settings, categories, featured] = await Promise.all([
    getSettings(),
    getCategoryList(),
    db.product.findMany({
      where: PUBLISHED,
      orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
      take: 8,
      select: cardSelect(region?.id ?? null),
    }),
  ]);
  const top = categories.filter((c) => c.depth === 0);
  const bySlug = new Map(categories.map((c) => [c.slug, c]));
  const service = (slug: string) => SERVICES.find((s) => s.slug === slug)!;
  const panels: ChooserPanel[] = AUDIENCES.map((a) => ({
    id: a.id,
    label: a.label,
    icon: a.icon,
    lead: a.lead,
    services: a.services.map(service).map((s) => ({ slug: s.slug, name: s.name, summary: s.summary })),
    categories: a.categories.flatMap((slug) => {
      const c = bySlug.get(slug);
      return c ? [{ slug: c.slug, name: c.name }] : [];
    }),
  }));
  const whatsapp = CONTACT.phone.replace(/[^\d]/g, "");
  const tel = CONTACT.phone.replace(/\s/g, "");

  return (
    <div className="home2">
      <JsonLd data={businessJsonLd()} />

      <section className="h2-hero" aria-labelledby="hero-heading">
        <div className="h2-hero-text">
          <p className="h2-eyebrow">{CONTACT.address}</p>
          {/* Title from the client's notes (Nix 2026-12-26 06:07 Lagos); the line under it is the original site's tagline. */}
          <h1 id="hero-heading">Welcome to Soundistilled Ventures</h1>
          <p className="h2-tagline">
            We help give your audience the <span className="h2-glow">best listening experience</span>
          </p>
          <p className="h2-lead">Professional audio equipment, acoustic design and event sound for churches, venues, studios and events across Nigeria.</p>
          <div className="h2-actions">
            <Link href="/shop" className="btn btn-primary btn-big">
              <Icon name="cart" />
              Shop equipment
            </Link>
            <a href={`https://wa.me/${whatsapp}`} className="btn btn-ghost btn-big" rel="noopener" target="_blank">
              <Icon name="whatsapp" />
              Chat on WhatsApp<span className="visually-hidden"> (opens in a new tab)</span>
            </a>
          </div>
          <form action="/shop" method="get" role="search" aria-label="Search the shop" className="h2-search">
            <label htmlFor="home-q" className="visually-hidden">
              What are you looking for?
            </label>
            <input id="home-q" name="q" type="search" placeholder="Try “wireless microphone” or “line array”" />
            <button type="submit" className="btn btn-primary">
              <Icon name="search" />
              Search
            </button>
          </form>
        </div>
        <HeroScene
          fallback={
            <div className="h2-meter">
              {Array.from({ length: 14 }, (_, i) => (
                <span key={i} style={{ "--i": i } as React.CSSProperties} />
              ))}
            </div>
          }
        />
      </section>

      <section className="h2-chain" aria-labelledby="chain-heading">
        <h2 id="chain-heading" className="h2-section-title">
          One team, from the first plan to the last song
        </h2>
        <ol className="h2-chain-list">
          {CHAIN.map((c, i) => (
            <li key={c.step}>
              <span className="h2-chain-num" aria-hidden="true">
                0{i + 1}
              </span>
              <h3>{c.step}</h3>
              <p>{c.text}</p>
              <ul className="h2-chain-links">
                {c.services.map((slug) => (
                  <li key={slug}>
                    <Link href={`/services/${slug}`}>{service(slug).name}</Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </section>

      <section className="h2-band" aria-labelledby="chooser-heading">
        <h2 id="chooser-heading" className="h2-section-title">
          Who are you setting up for?
        </h2>
        <SetupChooser panels={panels} />
      </section>

      {featured.length > 0 && (
        <section aria-labelledby="featured-heading" className="h2-section">
          <div className="home-section-head">
            <h2 id="featured-heading" className="h2-section-title">
              Featured equipment
            </h2>
            <Link href="/shop" className="h2-more">
              See all products
              <Icon name="arrow" />
            </Link>
          </div>
          <ul className="product-grid">
            {featured.map((p) => (
              <ProductCard key={p.id} product={p} currency={settings.currency} nonOfficialLabel={settings.nonOfficialLabel} />
            ))}
          </ul>
        </section>
      )}

      {top.length > 0 && (
        <section aria-labelledby="cat-heading" className="h2-section">
          <h2 id="cat-heading" className="h2-section-title">
            Shop by category
          </h2>
          <ul className="h2-cats">
            {top.map((c) => (
              <li key={c.id}>
                <Link href={`/shop/category/${c.slug}`}>
                  <Icon name={CATEGORY_ICONS[c.slug] ?? "speaker"} className="h2-cat-icon" />
                  <span>{c.name}</span>
                  <Icon name="arrow" className="h2-cat-arrow" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="services-heading" className="h2-section">
        <div className="home-section-head">
          <h2 id="services-heading" className="h2-section-title">
            What we do
          </h2>
          <Link href="/services" className="h2-more">
            All services
            <Icon name="arrow" />
          </Link>
        </div>
        <ul className="h2-services">
          {SERVICES.map((s) => (
            <li key={s.slug}>
              <Link href={`/services/${s.slug}`}>
                <img src={s.image} alt="" loading="lazy" />
                <span className="h2-service-body">
                  <span className="h2-service-name">
                    <Icon name={SERVICE_ICONS[s.slug] ?? "speaker"} />
                    {s.name}
                  </span>
                  <span className="h2-service-summary">{s.summary}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="h2-cta" aria-labelledby="cta-heading">
        <div>
          <h2 id="cta-heading">Not sure what you need?</h2>
          <p>Tell us about your space or your event, and we’ll recommend a setup and send you a quote.</p>
        </div>
        <ul className="h2-contact">
          <li>
            <a href={`https://wa.me/${whatsapp}`} rel="noopener" target="_blank">
              <Icon name="whatsapp" />
              WhatsApp {CONTACT.phone}
              <span className="visually-hidden"> (opens in a new tab)</span>
            </a>
          </li>
          <li>
            <a href={`tel:${tel}`}>
              <Icon name="phone" />
              Call {CONTACT.phone}
            </a>
          </li>
          <li>
            <a href={`mailto:${CONTACT.email}`}>
              <Icon name="mail" />
              {CONTACT.email}
            </a>
          </li>
          <li>
            <Link href="/contact">
              <Icon name="pin" />
              Contact page and enquiry form
            </Link>
          </li>
        </ul>
      </section>
    </div>
  );
}
