import Link from "next/link";

export const metadata = { title: "Page not found" };

// Shown for addresses that match no page at all. Pages inside the shop use the shop's own version.
export default function NotFound() {
  return (
    <main id="main" className="store-message store-message-bare">
      <img src="/logo-small.jpeg" alt="Soundistilled" width={64} height={64} />
      <h1>We couldn&apos;t find that page</h1>
      <p>The page may have moved, or the link may be mistyped.</p>
      <form action="/shop" method="get" role="search" className="store-search">
        <label htmlFor="nf-q" className="visually-hidden">
          Search products
        </label>
        <input id="nf-q" name="q" type="search" placeholder="Search products" />
        <button type="submit">Search</button>
      </form>
      <p>
        <Link href="/">Home</Link> · <Link href="/shop">Shop</Link> · <Link href="/contact">Contact</Link>
      </p>
    </main>
  );
}
