import { SubmitButton } from "@/components/SubmitButton";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { ADMIN_PAGE_SIZE, AdminPager, pageFrom } from "@/components/AdminPager";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Flash } from "@/components/Flash";
import { bulkProducts } from "./actions";
import { SelectAll } from "./SelectAll";
import { descendantIds, getCategoryList } from "@/lib/categories";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { adminSourceLabels, getSettings } from "@/lib/settings";

export const metadata = { title: "Products" };

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default async function ProductsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const q = one(params.q).trim();
  const status = one(params.status);
  const brandId = one(params.brand);
  const categoryId = one(params.category);
  const source = one(params.source);
  const stock = one(params.stock);

  const [categories, brands, settings] = await Promise.all([
    getCategoryList(),
    db.brand.findMany({ orderBy: { name: "asc" } }),
    getSettings(),
  ]);
  const labels = adminSourceLabels(settings);

  const where: Prisma.ProductWhereInput = {};
  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { sku: { contains: q, mode: "insensitive" } },
      { productType: { contains: q, mode: "insensitive" } },
      { variants: { some: { OR: [{ name: { contains: q, mode: "insensitive" } }, { sku: { contains: q, mode: "insensitive" } }] } } },
      { series: { name: { contains: q, mode: "insensitive" } } },
      { brand: { name: { contains: q, mode: "insensitive" } } },
    ];
  }
  if (status === "DRAFT" || status === "PUBLISHED") where.status = status;
  if (source === "OFFICIAL" || source === "NON_OFFICIAL") where.source = source;
  if (brandId) where.brandId = brandId;
  if (stock === "out") where.stock = { lte: 0 };
  if (categoryId) {
    // Include products in sub-categories too.
    where.categories = { some: { categoryId: { in: [...descendantIds(categories, categoryId)] } } };
  }

  const page = pageFrom(params);
  const [total, products] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({
    where,
    orderBy: { updatedAt: "desc" },
    skip: (page - 1) * ADMIN_PAGE_SIZE,
    take: ADMIN_PAGE_SIZE,
    include: {
      brand: true,
      series: true,
      images: { orderBy: { sortOrder: "asc" }, take: 1 },
      categories: { include: { category: true } },
    },
  }),
  ]);
  const backQuery = `?${new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => typeof e[1] === "string" && e[0] !== "msg" && e[0] !== "error")).toString()}`;
  const filtered = Boolean(q || status || brandId || categoryId || source || stock);

  return (
    <>
      <div className="page-head">
        <h1>Products</h1>
        <div className="actions">
          <a className="btn" href="/api/admin/products-csv">
            Download as spreadsheet
          </a>
          <Link className="btn" href="/admin/products/import">
            Import from spreadsheet
          </Link>
          <Link className="btn btn-primary" href="/admin/products/new">
            Add a product
          </Link>
        </div>
      </div>
      <Flash params={params} />

      <form className="filters card" role="search" aria-label="Filter products">
        <div>
          <label htmlFor="q">Search</label>
          <input id="q" name="q" type="search" defaultValue={q} placeholder="Name, SKU, type, brand or series" />
        </div>
        <div>
          <label htmlFor="category">Category</label>
          <select id="category" name="category" defaultValue={categoryId}>
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {"\u00a0\u00a0".repeat(c.depth)}
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="brand">Brand</label>
          <select id="brand" name="brand" defaultValue={brandId}>
            <option value="">All brands</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="status">Status</label>
          <select id="status" name="status" defaultValue={status}>
            <option value="">Any status</option>
            <option value="PUBLISHED">Published</option>
            <option value="DRAFT">Draft</option>
          </select>
        </div>
        <div className="actions">
          <SubmitButton className="btn btn-primary">
            Filter
          </SubmitButton>
          {filtered && (
            <Link className="btn" href="/admin/products">
              Clear
            </Link>
          )}
        </div>
        <div>
          <label htmlFor="source">Source</label>
          <select id="source" name="source" defaultValue={source}>
            <option value="">Any source</option>
            <option value="OFFICIAL">{labels.official}</option>
            <option value="NON_OFFICIAL">{labels.nonOfficial}</option>
          </select>
        </div>
        <div>
          <label htmlFor="stock">Stock</label>
          <select id="stock" name="stock" defaultValue={stock}>
            <option value="">Any stock</option>
            <option value="out">Out of stock</option>
          </select>
        </div>
      </form>

      <AdminPager basePath="/admin/products" params={params} page={page} total={total} noun="products" />

      {products.length === 0 ? (
        <div className="card empty">
          {filtered ? "No products match these filters." : "No products yet."}{" "}
          <Link href="/admin/products/new">Add a product</Link>
        </div>
      ) : (
        <form>
          <input type="hidden" name="back" value={backQuery} />
          <div className="bulk-bar">
            <span className="muted">With ticked products:</span>
            <SubmitButton className="btn btn-small" formAction={bulkProducts.bind(null, "publish")} busyText="Publishing">
              Publish
            </SubmitButton>
            <SubmitButton className="btn btn-small" formAction={bulkProducts.bind(null, "draft")} busyText="Moving to draft">
              Move to draft
            </SubmitButton>
            <ConfirmButton className="btn btn-danger btn-small" formAction={bulkProducts.bind(null, "delete")} message="Delete the ticked products and their photos? This can't be undone.">
              Delete
            </ConfirmButton>
          </div>
        <div className="table-wrap">
          <table>
            <caption className="visually-hidden">Products</caption>
            <thead>
              <tr>
                <th scope="col">
                  <SelectAll />
                </th>
                <th scope="col">
                  <span className="visually-hidden">Photo</span>
                </th>
                <th scope="col">Name</th>
                <th scope="col">Brand / series</th>
                <th scope="col">Categories</th>
                <th scope="col">Price</th>
                <th scope="col">Stock</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id}>
                  <td>
                    <input type="checkbox" name="ids" value={p.id} aria-label={`Select ${p.name}`} />
                  </td>
                  <td>
                    {p.images[0] ? (
                      <img className="thumb" src={p.images[0].url} alt="" loading="lazy" />
                    ) : (
                      <span className="thumb-empty">No photo</span>
                    )}
                  </td>
                  <td>
                    <Link href={`/admin/products/${p.id}`}>
                      <strong>{p.name}</strong>
                    </Link>
                    <div className="muted">
                      {[p.productType, p.sku, p.source === "NON_OFFICIAL" ? labels.nonOfficial : null]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  </td>
                  <td>
                    {p.brand?.name ?? <span className="muted">–</span>}
                    {p.series && <div className="muted">{p.series.name}</div>}
                  </td>
                  <td>{p.categories.map((c) => c.category.name).join(", ") || <span className="muted">–</span>}</td>
                  <td>{formatMoney(p.price, settings.currency)}</td>
                  <td>{p.stock > 0 ? p.stock : <span className="muted">Out of stock</span>}</td>
                  <td>
                    <span className={`badge ${p.status === "PUBLISHED" ? "badge-published" : "badge-draft"}`}>
                      {p.status === "PUBLISHED" ? "Published" : "Draft"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </form>
      )}
    </>
  );
}
