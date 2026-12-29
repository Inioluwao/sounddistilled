import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/Icon";
import { Catalog } from "@/components/store/Catalog";
import { descendantIds, getCategoryList } from "@/lib/categories";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

async function load(slug: string) {
  const list = await getCategoryList();
  const category = list.find((c) => c.slug === slug);
  return category ? { list, category } : null;
}

export async function generateMetadata({ params }: Props) {
  const found = await load((await params).slug);
  if (!found) notFound();
  return { title: found.category.name };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const found = await load((await params).slug);
  if (!found) notFound();
  const { list, category } = found;
  const trail: typeof list = [];
  for (let c: (typeof list)[number] | undefined = category; c; c = list.find((x) => x.id === c!.parentId)) trail.unshift(c);
  const children = list.filter((c) => c.parentId === category.id);
  return (
    <>
      <div className="shop-band">
      <nav aria-label="Breadcrumb" className="store-breadcrumbs">
        <ol>
          <li>
            <Link href="/shop">Shop</Link>
          </li>
          {trail.slice(0, -1).map((c) => (
            <li key={c.id}>
              <Link href={`/shop/category/${c.slug}`}>{c.name}</Link>
            </li>
          ))}
          <li aria-current="page">{category.name}</li>
        </ol>
      </nav>
      <div className="store-page-head">
        <h1>{category.name}</h1>
      </div>
      {children.length > 0 && (
        <nav aria-label={`Inside ${category.name}`} className="category-chips">
          <ul>
            {children.map((c) => (
              <li key={c.id}>
                <Link href={`/shop/category/${c.slug}`}>
                  {c.name}
                  <Icon name="arrow" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      </div>
      <Catalog
        params={await searchParams}
        basePath={`/shop/category/${category.slug}`}
        categoryIds={[...descendantIds(list, category.id)]}
        heading={category.name}
      />
    </>
  );
}
