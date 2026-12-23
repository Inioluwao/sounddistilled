import Link from "next/link";
import { formatMoney } from "@/lib/money";
import { priceFor, type CardProduct } from "@/lib/storefront";

export function ProductCard({ product, currency, nonOfficialLabel }: { product: CardProduct; currency: string; nonOfficialLabel: string }) {
  const image = product.images[0];
  // With options that have their own prices, show the lowest as "From".
  const base = priceFor(product);
  const optionPrices = product.variants.map((v) => v.price ?? base);
  const price = optionPrices.length ? Math.min(...optionPrices) : base;
  const from = new Set(optionPrices).size > 1;
  const maker = product.source === "NON_OFFICIAL" ? product.series?.name : product.brand?.name ?? product.series?.name;
  return (
    <li className="product-card">
      <Link href={`/shop/product/${product.slug}`}>
        <div className="product-card-image">
          {image ? <img src={image.url} alt="" loading="lazy" /> : <span className="no-image" aria-hidden="true">No photo yet</span>}
        </div>
        <div className="product-card-body">
          {maker && <span className="product-card-maker">{maker}</span>}
          <span className="product-card-name">{product.name}</span>
          <span className="product-card-price">
            {from && "From "}
            {formatMoney(price, currency)}
            {product.compareAtPrice && product.compareAtPrice > price && (
              <s className="was">
                <span className="visually-hidden">Was </span>
                {formatMoney(product.compareAtPrice, currency)}
              </s>
            )}
          </span>
          <span className="product-card-tags">
            {product.source === "NON_OFFICIAL" && <span className="tag tag-nonofficial">{nonOfficialLabel}</span>}
            {product.stock <= 0 && <span className="tag tag-out">Out of stock</span>}
          </span>
        </div>
      </Link>
    </li>
  );
}
