import Link from "next/link";
import { ProductCard } from "@/components/store/ProductCard";
import { getCategoryList } from "@/lib/categories";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { SERVICES } from "@/lib/site-content";
import { cardSelect, getShopperRegion, PUBLISHED } from "@/lib/storefront";
import { businessJsonLd, JsonLd } from "@/components/store/JsonLd";

/**
 * New home page. It lives at /home until launch; then "/" switches from the
 * original site to this page when USE_NEW_HOME_PAGE=true is set in Vercel (see next.config.ts).
 */
export const metadata = { title: { absolute: "Soundistilled | Professional sound equipment and services" } };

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
  return (
    <>
      <JsonLd data={businessJsonLd()} />
      <section className="home-hero">
        <div>
          <h1>Sound that carries your message</h1>
          <p>Professional audio equipment, acoustic design and event sound for churches, venues and events across Nigeria.</p>
          <div className="actions">
            <Link href="/shop" className="btn btn-primary">
              Shop equipment
            </Link>
            <Link href="/services" className="btn btn-light">
              Our services
            </Link>
          </div>
        </div>
      </section>

      {featured.length > 0 && (
        <section aria-labelledby="featured-heading" className="home-section">
          <div className="home-section-head">
            <h2 id="featured-heading">Featured equipment</h2>
            <Link href="/shop">See all products</Link>
          </div>
          <ul className="product-grid">
            {featured.map((p) => (
              <ProductCard key={p.id} product={p} currency={settings.currency} nonOfficialLabel={settings.nonOfficialLabel} />
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="cat-heading" className="home-section">
        <h2 id="cat-heading">Shop by category</h2>
        <nav aria-labelledby="cat-heading" className="category-chips">
          <ul>
            {top.map((c) => (
              <li key={c.id}>
                <Link href={`/shop/category/${c.slug}`}>{c.name}</Link>
              </li>
            ))}
          </ul>
        </nav>
      </section>

      <section aria-labelledby="services-heading" className="home-section">
        <div className="home-section-head">
          <h2 id="services-heading">What we do</h2>
          <Link href="/services">All services</Link>
        </div>
        <ul className="service-grid">
          {SERVICES.map((s) => (
            <li key={s.slug} className="service-card">
              <Link href={`/services/${s.slug}`}>
                <img src={s.image} alt="" loading="lazy" />
                <span className="service-card-body">
                  <span className="service-card-name">{s.name}</span>
                  <span className="muted">{s.summary}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
