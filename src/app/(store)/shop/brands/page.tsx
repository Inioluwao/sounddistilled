import Link from "next/link";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { PUBLISHED } from "@/lib/storefront";

export const metadata = { title: "Brands", description: "Shop professional audio equipment by brand." };

export default async function BrandsPage() {
  const [brands, nonOfficial, settings] = await Promise.all([
    db.brand.findMany({
      where: { products: { some: PUBLISHED } },
      orderBy: { name: "asc" },
      select: { name: true, slug: true, _count: { select: { products: { where: PUBLISHED } } } },
    }),
    db.product.count({ where: { ...PUBLISHED, source: "NON_OFFICIAL" } }),
    getSettings(),
  ]);
  return (
    <>
      <div className="shop-band">
      <nav aria-label="Breadcrumb" className="store-breadcrumbs">
        <ol>
          <li>
            <Link href="/shop">Shop</Link>
          </li>
          <li aria-current="page">Brands</li>
        </ol>
      </nav>
      <div className="store-page-head">
        <h1>Shop by brand</h1>
      </div>
      </div>
      {brands.length === 0 && nonOfficial === 0 ? (
        <p className="muted">Products are on their way. Please check back soon.</p>
      ) : (
        <ul className="service-grid">
          {brands.map((b) => (
            <li key={b.slug} className="service-card">
              <Link href={`/shop?brand=${encodeURIComponent(b.slug)}`}>
                <span className="service-card-body">
                  <span className="service-card-name">{b.name}</span>
                  <span className="muted">
                    {b._count.products} {b._count.products === 1 ? "product" : "products"}
                  </span>
                </span>
              </Link>
            </li>
          ))}
          {nonOfficial > 0 && (
            <li className="service-card">
              <Link href="/shop?source=non-official">
                <span className="service-card-body">
                  <span className="service-card-name">{settings.nonOfficialLabel}</span>
                  <span className="muted">
                    {nonOfficial} {nonOfficial === 1 ? "product" : "products"}
                  </span>
                </span>
              </Link>
            </li>
          )}
        </ul>
      )}
    </>
  );
}
