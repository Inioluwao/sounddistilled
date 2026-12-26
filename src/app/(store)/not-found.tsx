import { Icon } from "@/components/Icon";
import Link from "next/link";

export const metadata = { title: "Page not found" };

export default function StoreNotFound() {
  return (
    <section className="store-message">
      <h1>We couldn&apos;t find that page</h1>
      <p>The product or page may have moved, or the link may be mistyped.</p>
      <form action="/shop" method="get" role="search" aria-label="Search from this page" className="store-search">
        <label htmlFor="nf-q" className="visually-hidden">
          Search products
        </label>
        <input id="nf-q" name="q" type="search" placeholder="Search products" />
        <button type="submit">
          <Icon name="search" />
          Search
        </button>
      </form>
      <p>
        <Link href="/shop">Browse the shop</Link> or <Link href="/contact">contact us</Link>.
      </p>
    </section>
  );
}
