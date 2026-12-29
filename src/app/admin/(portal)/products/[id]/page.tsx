import { SubmitButton } from "@/components/SubmitButton";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Flash } from "@/components/Flash";
import { db } from "@/lib/db";
import { formatMoney, toInputAmount } from "@/lib/money";
import { adminSourceLabels, getSettings } from "@/lib/settings";
import { uploadMode } from "@/lib/storage";
import { deleteProduct, duplicateProduct, saveRegionPrices, saveVariants, updateProduct } from "../actions";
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
      variants: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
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
        stockFromOptions={product.variants.length > 0}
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
          discountable: product.discountable,
          lowStockAlert: product.lowStockAlert == null ? "" : String(product.lowStockAlert),
          source: product.source === "NON_OFFICIAL" ? "NON_OFFICIAL" : "OFFICIAL",
          categoryIds: product.categories.map((c) => c.categoryId),
        }}
        {...options}
        currency={settings.currency}
        sourceLabels={adminSourceLabels(settings)}
        withImages={false}
        photosLater={false}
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
                <SubmitButton className="btn btn-primary">
                  Save location prices
                </SubmitButton>
              </div>
            </details>
          </form>
        )}
      </section>

      <section className="card" id="options" aria-labelledby="options-heading">
        <h2 id="options-heading">Options</h2>
        <p className="card-note">
          For a product sold in more than one version, like colours or cable lengths. Shoppers must pick one. Each option has its own stock;
          leave its price empty to use the product&apos;s price ({formatMoney(product.price, settings.currency)}, or the location price).
          Leave this empty for a product without options.
        </p>
        <form action={saveVariants.bind(null, product.id)}>
          <div className="table-wrap">
            <table className="options-table">
              <caption className="visually-hidden">Options of {product.name}</caption>
              <thead>
                <tr>
                  <th scope="col">Option name</th>
                  <th scope="col">SKU</th>
                  <th scope="col">Price ({settings.currency})</th>
                  <th scope="col">In stock</th>
                  <th scope="col">Low stock alert</th>
                  <th scope="col">Order</th>
                  <th scope="col">Remove</th>
                </tr>
              </thead>
              <tbody>
                {product.variants.map((v, i) => (
                  <tr key={v.id}>
                    <td>
                      <input aria-label={`Option ${i + 1} name`} name={`v_${v.id}_name`} defaultValue={v.name} required maxLength={120} />
                    </td>
                    <td>
                      <input aria-label={`Option ${i + 1} SKU`} name={`v_${v.id}_sku`} defaultValue={v.sku ?? ""} maxLength={80} />
                    </td>
                    <td>
                      <input aria-label={`Option ${i + 1} price`} name={`v_${v.id}_price`} inputMode="decimal" defaultValue={toInputAmount(v.price)} placeholder={toInputAmount(product.price)} />
                    </td>
                    <td>
                      <input aria-label={`Option ${i + 1} stock`} name={`v_${v.id}_stock`} type="number" min={0} step={1} defaultValue={v.stock} />
                    </td>
                    <td>
                      <input aria-label={`Option ${i + 1} low stock alert (empty = product's level)`} name={`v_${v.id}_alert`} type="number" min={0} step={1} defaultValue={v.lowStockAlert ?? ""} placeholder="—" />
                    </td>
                    <td>
                      <input aria-label={`Option ${i + 1} position`} name={`v_${v.id}_order`} type="number" min={0} step={1} defaultValue={i + 1} />
                    </td>
                    <td>
                      <input aria-label={`Remove option ${v.name}`} type="checkbox" name={`v_${v.id}_remove`} />
                    </td>
                  </tr>
                ))}
                {[0, 1, 2, 3, 4].slice(0, product.variants.length ? 2 : 3).map((n) => (
                  <tr key={`new-${n}`}>
                    <td>
                      <input aria-label={`New option ${n + 1} name`} name={`new_${n}_name`} maxLength={120} placeholder={n === 0 && !product.variants.length ? "e.g. Black" : ""} />
                    </td>
                    <td>
                      <input aria-label={`New option ${n + 1} SKU`} name={`new_${n}_sku`} maxLength={80} />
                    </td>
                    <td>
                      <input aria-label={`New option ${n + 1} price`} name={`new_${n}_price`} inputMode="decimal" placeholder={toInputAmount(product.price)} />
                    </td>
                    <td>
                      <input aria-label={`New option ${n + 1} stock`} name={`new_${n}_stock`} type="number" min={0} step={1} />
                    </td>
                    <td>
                      <input aria-label={`New option ${n + 1} low stock alert (empty = product's level)`} name={`new_${n}_alert`} type="number" min={0} step={1} />
                    </td>
                    <td />
                    <td />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="actions" style={{ marginTop: 12 }}>
            <SubmitButton className="btn btn-primary">
              Save options
            </SubmitButton>
          </div>
        </form>
      </section>

      <section className="card" aria-labelledby="copy-heading">
        <h2 id="copy-heading">Make a copy</h2>
        <p className="card-note">Starts a new draft with the same details, categories, location prices and options, for a similar product. Photos and SKUs aren&apos;t copied.</p>
        <form action={duplicateProduct.bind(null, product.id)}>
          <SubmitButton className="btn" busyText="Copying the product">
            Copy this product
          </SubmitButton>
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
