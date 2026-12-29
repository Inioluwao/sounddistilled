import { SubmitButton } from "@/components/SubmitButton";
import { Icon } from "@/components/Icon";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Gallery } from "@/components/store/Gallery";
import { ProductCard } from "@/components/store/ProductCard";
import { ShareButton } from "@/components/store/ShareButton";
import { TrackView } from "@/components/store/TrackView";
import { worksWellWith } from "@/lib/suggestions";
import { getCategoryList } from "@/lib/categories";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { getSettings } from "@/lib/settings";
import { CONTACT } from "@/lib/site-content";
import { absoluteUrl } from "@/lib/site-url";
import { parseSpecs } from "@/lib/specs";
import { breadcrumbJsonLd, JsonLd } from "@/components/store/JsonLd";
import { ReviewForm } from "./ReviewForm";
import { addToCart } from "../../../actions";
import { getShopperRegion, priceFor, PUBLISHED } from "@/lib/storefront";

type Props = { params: Promise<{ slug: string }>; searchParams?: Promise<Record<string, string | string[] | undefined>> };

function load(slug: string, regionId: string | null) {
  return db.product.findFirst({
    where: { ...PUBLISHED, slug },
    include: {
      brand: { select: { name: true, slug: true } },
      series: { select: { name: true } },
      images: { orderBy: { sortOrder: "asc" }, select: { url: true, alt: true } },
      categories: { select: { categoryId: true } },
      regionPrices: { where: { regionId: regionId ?? "__none__" }, select: { price: true } },
      variants: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], select: { id: true, name: true, price: true, stock: true } },
    },
  });
}

export async function generateMetadata({ params }: Props) {
  const product = await load((await params).slug, null);
  if (!product) notFound();
  const image = product.images[0]?.url;
  return {
    title: product.name,
    description: product.description?.slice(0, 160),
    alternates: { canonical: absoluteUrl(`/shop/product/${product.slug}`) },
    openGraph: { title: product.name, description: product.description?.slice(0, 160), images: image ? [image.startsWith("/") ? absoluteUrl(image) : image] : undefined },
  };
}

export default async function ProductPage({ params, searchParams }: Props) {
  const optionMissing = (await searchParams)?.option === "required";
  const region = await getShopperRegion();
  const [product, settings, categories] = await Promise.all([load((await params).slug, region?.id ?? null), getSettings(), getCategoryList()]);
  if (!product) notFound();

  const basePrice = priceFor(product);
  // With options, each option can have its own price; the page shows the lowest as "From".
  const optionPrices = product.variants.map((v) => v.price ?? basePrice);
  const price = optionPrices.length ? Math.min(...optionPrices) : basePrice;
  const pricesDiffer = new Set(optionPrices).size > 1;
  const nonOfficial = product.source === "NON_OFFICIAL";
  const mainCategory = categories.filter((c) => product.categories.some((pc) => pc.categoryId === c.id)).sort((a, b) => b.depth - a.depth)[0];
  const trail: typeof categories = [];
  for (let c = mainCategory; c; c = categories.find((x) => x.id === c!.parentId)!) trail.unshift(c);

  // Approved reviews, when the shop has turned reviews on.
  const reviewsOn = settings.reviewsEnabled === "yes";
  const [reviews, reviewStats] = reviewsOn
    ? await Promise.all([
        db.review.findMany({ where: { productId: product.id, status: "APPROVED" }, orderBy: { createdAt: "desc" }, take: 20 }),
        db.review.aggregate({ where: { productId: product.id, status: "APPROVED" }, _avg: { rating: true }, _count: true }),
      ])
    : [[], null];
  const reviewCount = reviewStats?._count ?? 0;
  const average = reviewStats?._avg.rating ?? 0;

  // "Works well with": this shopper's history, then everyone's, then related categories (src/lib/suggestions.ts).
  const related = await worksWellWith({ id: product.id, categoryIds: product.categories.map((c) => c.categoryId) }, region?.id ?? null);

  const enquiry = encodeURIComponent(`Hello Soundistilled, I'm interested in: ${product.name}${product.sku ? ` (${product.sku})` : ""}`);
  const whatsapp = CONTACT.phone.replace(/[^\d]/g, "");

  const specs = parseSpecs(product.specs);
  // Product details for search engines (Google shopping results).
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description ?? undefined,
    sku: product.sku ?? undefined,
    image: product.images.map((i) => (i.url.startsWith("/") ? absoluteUrl(i.url) : i.url)),
    brand: !nonOfficial && product.brand ? { "@type": "Brand", name: product.brand.name } : undefined,
    category: mainCategory?.name,
    aggregateRating: reviewCount ? { "@type": "AggregateRating", ratingValue: average.toFixed(1), reviewCount } : undefined,
    additionalProperty: specs.filter((r) => r.label).length
      ? specs.filter((r) => r.label).map((r) => ({ "@type": "PropertyValue", name: r.label, value: r.value }))
      : undefined,
    offers: {
      "@type": "Offer",
      url: absoluteUrl(`/shop/product/${product.slug}`),
      priceCurrency: settings.currency,
      price: ((product.variants.length ? Math.min(...product.variants.map((v) => v.price ?? product.price)) : product.price) / 100).toFixed(2),
      availability: product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
      seller: { "@type": "Organization", name: "Soundistilled Ventures" },
    },
  };

  return (
    <>
      {/* "<" is escaped so product text can never close the script tag. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Shop", path: "/shop" },
          ...trail.map((c) => ({ name: c.name, path: `/shop/category/${c.slug}` })),
          { name: product.name, path: `/shop/product/${product.slug}` },
        ])}
      />
      <TrackView productId={product.id} />
      <nav aria-label="Breadcrumb" className="store-breadcrumbs">
        <ol>
          <li>
            <Link href="/shop">Shop</Link>
          </li>
          {trail.map((c) => (
            <li key={c.id}>
              <Link href={`/shop/category/${c.slug}`}>{c.name}</Link>
            </li>
          ))}
          <li aria-current="page">{product.name}</li>
        </ol>
      </nav>

      <div className="product-detail">
        <Gallery images={product.images} name={product.name} />
        <div className="product-info">
          {!nonOfficial && product.brand && (
            <Link href={`/shop?brand=${product.brand.slug}`} className="product-maker">
              {product.brand.name}
            </Link>
          )}
          <h1>{product.name}</h1>
          <p className="product-price">
            {pricesDiffer && "From "}
            {formatMoney(price, settings.currency)}
            {product.compareAtPrice && product.compareAtPrice > price && (
              <s className="was">
                <span className="visually-hidden">Was </span>
                {formatMoney(product.compareAtPrice, settings.currency)}
              </s>
            )}
          </p>
          <p className="muted">{region ? `Price for ${region.name}.` : "Prices can differ by location. You choose yours at checkout."}</p>
          <p className={product.stock > 0 ? "stock stock-in" : "stock stock-out"}>{product.stock > 0 ? "In stock" : "Out of stock"}</p>
          {product.stock <= 0 && (
            <p>
              <Link href={`/contact?product=${encodeURIComponent(product.slug)}`}>Ask us when it&apos;s back</Link>
            </p>
          )}

          <dl className="product-facts">
            {product.productType && (
              <>
                <dt>Type</dt>
                <dd>{product.productType}</dd>
              </>
            )}
            {product.series && (
              <>
                <dt>Series</dt>
                <dd>{product.series.name}</dd>
              </>
            )}
            {product.sku && (
              <>
                <dt>SKU</dt>
                <dd>{product.sku}</dd>
              </>
            )}
            <dt>Stock type</dt>
            <dd>{nonOfficial ? <span className="tag tag-nonofficial">{settings.nonOfficialLabel}</span> : settings.officialLabel}</dd>
          </dl>

          {product.stock > 0 && (
            <form action={addToCart} className="add-to-cart">
              <input type="hidden" name="productId" value={product.id} />
              <input type="hidden" name="back" value={`/shop/product/${product.slug}`} />
              {product.variants.length > 0 && (
                <div className="field add-to-cart-option">
                  <label htmlFor="variantId">Option</label>
                  <select id="variantId" name="variantId" required defaultValue="" aria-invalid={optionMissing || undefined} aria-describedby={optionMissing ? "option-error" : undefined}>
                    <option value="" disabled>
                      Choose an option
                    </option>
                    {product.variants.map((v) => (
                      <option key={v.id} value={v.id} disabled={v.stock <= 0}>
                        {v.name}: {formatMoney(v.price ?? basePrice, settings.currency)}
                        {v.stock <= 0 ? " (out of stock)" : ""}
                      </option>
                    ))}
                  </select>
                  {optionMissing && (
                    <p id="option-error" className="field-error" role="alert">
                      Please choose an option.
                    </p>
                  )}
                </div>
              )}
              <label htmlFor="quantity">Quantity</label>
              <input id="quantity" name="quantity" type="number" min={1} max={Math.min(99, product.stock)} defaultValue={1} />
              <SubmitButton className="btn btn-primary" busyText="Adding to your cart">
                <Icon name="cart" />
                Add to cart
              </SubmitButton>
            </form>
          )}
          <div className="product-actions">
            <ShareButton url={absoluteUrl(`/shop/product/${product.slug}`)} title={product.name} />
          </div>
          <details className="accordion">
            <summary>Find out more</summary>
            <div className="accordion-body">
              <p>Questions about this item, delivery or a bulk order? We reply quickly.</p>
              <div className="product-actions">
                <a className="btn" href={`https://wa.me/${whatsapp}?text=${enquiry}`} rel="noopener">
                  <Icon name="whatsapp" />
                  Ask about this on WhatsApp
                </a>
                <a className="btn" href={`mailto:${CONTACT.email}?subject=${enquiry}`}>
                  <Icon name="mail" />
                  Email us
                </a>
              </div>
            </div>
          </details>

          {product.description && (
            <section className="product-description" aria-labelledby="desc-heading">
              <h2 id="desc-heading">Description</h2>
              {product.description.split(/\n{2,}/).map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </section>
          )}
          {specs.length > 0 && (
            <section className="product-specs" aria-labelledby="specs-heading">
              <h2 id="specs-heading">Specifications</h2>
              <table>
                <tbody>
                  {specs.map((r, i) => (
                    <tr key={i}>
                      {r.label ? <th scope="row">{r.label}</th> : <td />}
                      <td>{r.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </div>
      </div>

      {reviewsOn && (
        <section aria-labelledby="reviews-heading" className="reviews">
          <h2 id="reviews-heading">Reviews</h2>
          {reviewCount > 0 ? (
            <p className="muted">
              {average.toFixed(1)} out of 5 stars, from {reviewCount} review{reviewCount === 1 ? "" : "s"}.
            </p>
          ) : (
            <p className="muted">No reviews yet.</p>
          )}
          {reviews.length > 0 && (
            <ul className="review-list">
              {reviews.map((r) => (
                <li key={r.id} className="review">
                  <p className="review-stars-line">
                    <span aria-hidden="true">{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</span>
                    <span className="visually-hidden">{r.rating} out of 5 stars</span> <strong>{r.name}</strong>{" "}
                    <span className="muted">{r.createdAt.toLocaleDateString("en-NG", { timeZone: "Africa/Lagos", day: "numeric", month: "short", year: "numeric" })}</span>
                  </p>
                  <p>{r.body}</p>
                </li>
              ))}
            </ul>
          )}
          <ReviewForm productId={product.id} />
        </section>
      )}

      {related.length > 0 && (
        <section aria-labelledby="related-heading" className="related">
          <h2 id="related-heading">Works well with</h2>
          <ul className="product-grid">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} currency={settings.currency} nonOfficialLabel={settings.nonOfficialLabel} />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
