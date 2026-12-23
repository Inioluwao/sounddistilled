import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Flash } from "@/components/Flash";
import { db } from "@/lib/db";
import { formatMoney, toInputAmount } from "@/lib/money";
import { adminSourceLabels, getSettings } from "@/lib/settings";
import { uploadMode } from "@/lib/storage";
import { deleteProduct, duplicateProduct, saveRegionPrices, updateProduct } from "../actions";
import { getProductFormOptions } from "../form-data";
import { ProductForm } from "../ProductForm";
import { ImageManager } from "./ImageManager";

export const metadata = { title: "Edit product" };

export default async function EditProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const product = await db.product.findUnique({
    where: { id },
    include: {
      images: { orderBy: { sortOrder: "asc" } },
      categories: true,
      regionPrices: true,
    },
  });
  if (!product) notFound();

  const [options, settings, regions] = await Promise.all([
    getProductFormOptions(),
    getSettings(),
    db.region.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
  ]);
  const overrides = new Map(product.regionPrices.map((rp) => [rp.regionId, rp.price]));
  const skipped = typeof query.skipped === "string" ? Number(query.skipped) : 0;

  return (
    <>
      <div className="breadcrumbs">
        <Link href="/admin/products">Products</Link>
      </div>
      <div className="page-head">
        <h1>{product.name}</h1>
        <span className={`badge ${product.status === "PUBLISHED" ? "badge-published" : "badge-draft"}`}>
          {product.status === "PUBLISHED" ? "Published" : "Draft"}
        </span>
      </div>
      <Flash params={query} />
      {skipped > 0 && (
        <div className="notice notice-error" role="alert">
          {skipped} file{skipped === 1 ? " wasn't" : "s weren't"} added because {skipped === 1 ? "it isn't" : "they aren't"} a supported
          image or {skipped === 1 ? "is" : "are"} over 10 MB.
        </div>
      )}

      <section className="card" aria-labelledby="photos-heading">
        <h2 id="photos-heading">Photos</h2>
        <ImageManager
          productId={product.id}
          productName={product.name}
          images={product.images.map((img) => ({ id: img.id, url: img.url, alt: img.alt ?? "" }))}
          uploadMode={uploadMode()}
        />
      </section>

      <ProductForm
        action={updateProduct.bind(null, product.id)}
        initial={{
          name: product.name,
          slug: product.slug,
          sku: product.sku ?? "",
          description: product.description ?? "",
          specs: product.specs ?? "",
          productType: product.productType ?? "",
          brandId: product.brandId ?? "",
          seriesId: product.seriesId ?? "",
          price: toInputAmount(product.price),
          compareAtPrice: toInputAmount(product.compareAtPrice),
          stock: String(product.stock),
          status: product.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
          featured: product.featured,
          source: product.source === "NON_OFFICIAL" ? "NON_OFFICIAL" : "OFFICIAL",
          categoryIds: product.categories.map((c) => c.categoryId),
        }}
        {...options}
        currency={settings.currency}
        sourceLabels={adminSourceLabels(settings)}
        withImages={false}
        submitLabel="Save changes"
      />

      <section className="card" id="location-prices" aria-labelledby="location-heading" style={{ marginTop: 20 }}>
        <h2 id="location-heading">Prices by location</h2>
        <p className="card-note">
          Leave a box empty to use the normal price ({formatMoney(product.price, settings.currency)}). Fill it in to charge a different price
          for buyers in that location.
        </p>
        {regions.length === 0 ? (
          <p className="muted">
            No active locations. <Link href="/admin/regions">Set up locations</Link>.
          </p>
        ) : (
          <form action={saveRegionPrices.bind(null, product.id)}>
            <details open={overrides.size > 0}>
              <summary>
                {overrides.size === 0
                  ? "Show all locations"
                  : `${overrides.size} location${overrides.size === 1 ? " has" : "s have"} its own price`}
              </summary>
              <div className="table-wrap" style={{ marginTop: 12 }}>
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Location</th>
                      <th scope="col">Price ({settings.currency})</th>
                    </tr>
                  </thead>
                  <tbody>
                    {regions.map((r) => (
                      <tr key={r.id}>
                        <td>
                          <label htmlFor={`price_${r.id}`} style={{ fontWeight: 400, margin: 0 }}>
                            {r.name}
                          </label>
                        </td>
                        <td>
                          <input
                            id={`price_${r.id}`}
                            name={`price_${r.id}`}
                            type="text"
                            inputMode="decimal"
                            defaultValue={toInputAmount(overrides.get(r.id))}
                            placeholder={toInputAmount(product.price)}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="actions" style={{ marginTop: 12 }}>
                <button type="submit" className="btn btn-primary">
                  Save location prices
                </button>
              </div>
            </details>
          </form>
        )}
      </section>

      <section className="card" aria-labelledby="copy-heading">
        <h2 id="copy-heading">Make a copy</h2>
        <p className="card-note">Starts a new draft with the same details, categories and location prices, for a similar product. Photos and SKU aren&apos;t copied.</p>
        <form action={duplicateProduct.bind(null, product.id)}>
          <button type="submit" className="btn">
            Copy this product
          </button>
        </form>
      </section>

      <section className="card" aria-labelledby="danger-heading">
        <h2 id="danger-heading">Delete product</h2>
        <p className="card-note">This removes the product and its photos for good.</p>
        <form action={deleteProduct.bind(null, product.id)}>
          <ConfirmButton message={`Delete "${product.name}" and its photos? This can't be undone.`}>Delete product</ConfirmButton>
        </form>
      </section>
    </>
  );
}
