import Link from "next/link";
import { notFound } from "next/navigation";
import { Gallery } from "@/components/store/Gallery";
import { ProductCard } from "@/components/store/ProductCard";
import { getCategoryList } from "@/lib/categories";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { getSettings } from "@/lib/settings";
import { CONTACT } from "@/lib/site-content";
import { addToCart } from "../../../actions";
import { cardSelect, getShopperRegion, priceFor, PUBLISHED } from "@/lib/storefront";

type Props = { params: Promise<{ slug: string }> };

function load(slug: string, regionId: string | null) {
  return db.product.findFirst({
    where: { ...PUBLISHED, slug },
    include: {
      brand: { select: { name: true, slug: true } },
      series: { select: { name: true } },
      images: { orderBy: { sortOrder: "asc" }, select: { url: true, alt: true } },
      categories: { select: { categoryId: true } },
      regionPrices: { where: { regionId: regionId ?? "__none__" }, select: { price: true } },
    },
  });
}

export async function generateMetadata({ params }: Props) {
  const product = await load((await params).slug, null);
  return { title: product?.name ?? "Product", description: product?.description?.slice(0, 160) };
}

export default async function ProductPage({ params }: Props) {
  const region = await getShopperRegion();
  const [product, settings, categories] = await Promise.all([load((await params).slug, region?.id ?? null), getSettings(), getCategoryList()]);
  if (!product) notFound();

  const price = priceFor(product);
  const nonOfficial = product.source === "NON_OFFICIAL";
  const mainCategory = categories.filter((c) => product.categories.some((pc) => pc.categoryId === c.id)).sort((a, b) => b.depth - a.depth)[0];
  const trail: typeof categories = [];
  for (let c = mainCategory; c; c = categories.find((x) => x.id === c!.parentId)!) trail.unshift(c);

  const related = await db.product.findMany({
    where: { ...PUBLISHED, NOT: { id: product.id }, categories: { some: { categoryId: { in: product.categories.map((c) => c.categoryId) } } } },
    orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
    take: 4,
    select: cardSelect(region?.id ?? null),
  });

  const enquiry = encodeURIComponent(`Hello Soundistilled, I'm interested in: ${product.name}${product.sku ? ` (${product.sku})` : ""}`);
  const whatsapp = CONTACT.phone.replace(/[^\d]/g, "");

  return (
    <>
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
            {formatMoney(price, settings.currency)}
            {product.compareAtPrice && product.compareAtPrice > price && (
              <s className="was">
                <span className="visually-hidden">Was </span>
                {formatMoney(product.compareAtPrice, settings.currency)}
              </s>
            )}
          </p>
          <p className="muted">{region ? `Price for ${region.name}.` : "Choose your location at the top to see the price for your area."}</p>
          <p className={product.stock > 0 ? "stock stock-in" : "stock stock-out"}>{product.stock > 0 ? "In stock" : "Out of stock"}</p>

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
              <label htmlFor="quantity">Quantity</label>
              <input id="quantity" name="quantity" type="number" min={1} max={Math.min(99, product.stock)} defaultValue={1} />
              <button type="submit" className="btn btn-primary">
                Add to cart
              </button>
            </form>
          )}
          <div className="product-actions">
            <a className="btn" href={`https://wa.me/${whatsapp}?text=${enquiry}`} rel="noopener">
              Ask about this on WhatsApp
            </a>
            <a className="btn" href={`mailto:${CONTACT.email}?subject=${enquiry}`}>
              Email us
            </a>
          </div>

          {product.description && (
            <section className="product-description" aria-labelledby="desc-heading">
              <h2 id="desc-heading">Description</h2>
              {product.description.split(/\n{2,}/).map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </section>
          )}
        </div>
      </div>

      {related.length > 0 && (
        <section aria-labelledby="related-heading" className="related">
          <h2 id="related-heading">You may also like</h2>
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
