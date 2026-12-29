import Link from "next/link";
import { Icon } from "@/components/Icon";
import { Catalog } from "@/components/store/Catalog";
import { getCategoryList } from "@/lib/categories";

export const metadata = { title: "Shop" };

export default async function ShopPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const top = (await getCategoryList()).filter((c) => c.depth === 0);
  return (
    <>
      {/* Coloured header area, so it stands apart from the products below (Nix 2026-12-29). */}
      <div className="shop-band">
      <div className="store-page-head">
        <h1>Shop</h1>
        <p>Professional audio equipment for churches, venues, studios and events.</p>
      </div>
      <nav aria-label="Categories" className="category-chips">
        <ul>
          {top.map((c) => (
            <li key={c.id}>
              <Link href={`/shop/category/${c.slug}`}>
                {c.name}
                <Icon name="arrow" />
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      </div>
      <Catalog params={params} basePath="/shop" heading="All products" />
    </>
  );
}
