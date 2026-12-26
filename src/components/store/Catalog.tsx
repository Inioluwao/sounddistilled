import { Icon } from "@/components/Icon";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { cardSelect, getShopperRegion, orderFor, PAGE_SIZE, PUBLISHED, SORTS } from "@/lib/storefront";
import { ProductCard } from "./ProductCard";
import { Drawer } from "./Drawer";

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

/**
 * Product grid with search, filters, sorting and pages, all in the address bar
 * so a filtered list can be shared or bookmarked. Works without JavaScript.
 */
export async function Catalog({
  params,
  basePath,
  categoryIds,
  heading,
}: {
  params: Params;
  basePath: string;
  /** Limit to these categories (a category and everything under it). */
  categoryIds?: string[];
  heading: string;
}) {
  const q = one(params.q).trim().slice(0, 100);
  const brand = one(params.brand);
  const source = one(params.source);
  const inStock = one(params.stock) === "in";
  const sort = SORTS.some((s) => s.value === one(params.sort)) ? one(params.sort) : "new";
  const page = Math.max(1, Math.min(1000, Number.parseInt(one(params.page), 10) || 1));

  const [settings, region] = await Promise.all([getSettings(), getShopperRegion()]);

  const where: Prisma.ProductWhereInput = { ...PUBLISHED };
  const and: Prisma.ProductWhereInput[] = [];
  if (categoryIds) and.push({ categories: { some: { categoryId: { in: categoryIds } } } });
  if (q) {
    and.push({
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { sku: { contains: q, mode: "insensitive" } },
        { productType: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
        { specs: { contains: q, mode: "insensitive" } },
        { variants: { some: { OR: [{ name: { contains: q, mode: "insensitive" } }, { sku: { contains: q, mode: "insensitive" } }] } } },
        { brand: { name: { contains: q, mode: "insensitive" } } },
        { series: { name: { contains: q, mode: "insensitive" } } },
      ],
    });
  }
  if (brand) and.push({ brand: { slug: brand } });
  if (source === "official" || source === "non-official") and.push({ source: source === "official" ? "OFFICIAL" : "NON_OFFICIAL" });
  if (inStock) and.push({ stock: { gt: 0 } });
  if (and.length) where.AND = and;

  const [total, products, brands] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({
      where,
      orderBy: orderFor(sort),
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: cardSelect(region?.id ?? null),
    }),
    db.brand.findMany({
      where: { products: { some: { ...PUBLISHED, ...(categoryIds ? { categories: { some: { categoryId: { in: categoryIds } } } } : {}) } } },
      orderBy: { name: "asc" },
      select: { name: true, slug: true },
    }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const activeCount = [q, brand, source, inStock ? "in" : ""].filter(Boolean).length;

  const link = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams();
    for (const [k, v] of Object.entries({ q, brand, source, stock: inStock ? "in" : "", sort: sort === "new" ? "" : sort, page: "" })) if (v) next.set(k, v);
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    const s = next.toString();
    return s ? `${basePath}?${s}` : basePath;
  };

  return (
    <div className="catalog">
      {/* Nix 2026-12-23: on phones, search and filters open in a side panel from a Filters button. */}
      <div className="catalog-side">
        <Drawer title="Filters" buttonLabel={
          <>
            <Icon name="filter" />
            Filters{activeCount ? ` (${activeCount})` : ""}
          </>
        } buttonClassName="btn filters-button" className="filters-drawer">
          <form method="get" action={basePath} className="catalog-filters" aria-label="Filter products">
            <h2 className="visually-hidden">Filters</h2>
            <div className="field">
              <label htmlFor="f-q">Search</label>
              <input id="f-q" name="q" type="search" defaultValue={q} />
            </div>
            {brands.length > 0 && (
              <div className="field">
                <label htmlFor="f-brand">Brand</label>
                <select id="f-brand" name="brand" defaultValue={brand}>
                  <option value="">All brands</option>
                  {brands.map((b) => (
                    <option key={b.slug} value={b.slug}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="field">
              <label htmlFor="f-source">Stock type</label>
              <select id="f-source" name="source" defaultValue={source}>
                <option value="">All</option>
                <option value="official">{settings.officialLabel}</option>
                <option value="non-official">{settings.nonOfficialLabel}</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="f-sort">Sort by</label>
              <select id="f-sort" name="sort" defaultValue={sort}>
                {SORTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field field-check">
              <input id="f-stock" name="stock" type="checkbox" value="in" defaultChecked={inStock} />
              <label htmlFor="f-stock">In stock only</label>
            </div>
            <div className="actions">
              <button type="submit" className="btn btn-primary">
                Show products
              </button>
              <Link href={basePath} className="btn">
                Clear
              </Link>
            </div>
          </form>
        </Drawer>
      </div>

      <section className="catalog-results" aria-labelledby="results-heading">
        <h2 id="results-heading" className="catalog-count">
          {heading}: {total} {total === 1 ? "product" : "products"}
          {q && <> for “{q}”</>}
        </h2>
        {region && <p className="muted">Prices shown for {region.name}.</p>}
        {products.length === 0 ? (
          <p className="empty">No products match. Try fewer filters or another search.</p>
        ) : (
          <ul className="product-grid">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} currency={settings.currency} nonOfficialLabel={settings.nonOfficialLabel} />
            ))}
          </ul>
        )}
        {pages > 1 && (
          <nav className="pager" aria-label="Pages">
            {page > 1 && <Link href={link({ page: page === 2 ? null : String(page - 1) })}>Previous</Link>}
            <span>
              Page {page} of {pages}
            </span>
            {page < pages && <Link href={link({ page: String(page + 1) })}>Next</Link>}
          </nav>
        )}
      </section>
    </div>
  );
}
