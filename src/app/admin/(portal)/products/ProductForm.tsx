"use client";

import { SubmitButton } from "@/components/SubmitButton";
import { useActionState, useMemo, useState } from "react";
import type { ProductFormState } from "./actions";

export type ProductFormValues = {
  name: string;
  slug: string;
  sku: string;
  description: string;
  specs: string;
  productType: string;
  brandId: string;
  seriesId: string;
  price: string;
  compareAtPrice: string;
  stock: string;
  status: "DRAFT" | "PUBLISHED";
  featured: boolean;
  discountable: boolean;
  lowStockAlert: string;
  source: "OFFICIAL" | "NON_OFFICIAL";
  categoryIds: string[];
};

type Option = { id: string; name: string };
type SeriesOption = Option & { brandId: string | null; brandName: string | null };
type CategoryOption = Option & { depth: number; path: string };

export function ProductForm({
  action,
  initial,
  brands,
  series,
  categories,
  productTypes,
  currency,
  sourceLabels,
  withImages,
  photosLater = true,
  submitLabel,
  stockFromOptions = false,
}: {
  action: (state: ProductFormState, formData: FormData) => Promise<ProductFormState>;
  initial: ProductFormValues;
  brands: Option[];
  series: SeriesOption[];
  categories: CategoryOption[];
  productTypes: string[];
  currency: string;
  sourceLabels: { official: string; nonOfficial: string };
  withImages: boolean;
  /** Show the note that photos come after saving (new products only). */
  photosLater?: boolean;
  submitLabel: string;
  /** True when the product has options: stock is then set per option. */
  stockFromOptions?: boolean;
}) {
  const [state, formAction] = useActionState(action, {});
  const [brandId, setBrandId] = useState(initial.brandId);
  const [categoryFilter, setCategoryFilter] = useState("");
  const errors = state.errors ?? {};

  // Only show series for the chosen brand (plus series with no brand).
  const visibleSeries = useMemo(
    () => series.filter((s) => !brandId || !s.brandId || s.brandId === brandId),
    [series, brandId],
  );
  const filterText = categoryFilter.trim().toLowerCase();

  const fieldProps = (name: string) => ({
    id: name,
    name,
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
  });
  const errorFor = (name: string) =>
    errors[name] ? (
      <p className="field-error" id={`${name}-error`}>
        {errors[name]}
      </p>
    ) : null;

  return (
    <form action={formAction} noValidate>
      {state.message && (
        <div className={`notice ${state.saved ? "notice-success" : "notice-error"}`} role={state.saved ? "status" : "alert"}>
          {state.message}
        </div>
      )}

      <section className="card">
        <h2>Basic details</h2>
        <div className="field">
          <label htmlFor="name">Product name</label>
          <input type="text" {...fieldProps("name")} defaultValue={initial.name} required />
          {errorFor("name")}
        </div>
        <div className="field">
          <label htmlFor="description">
            Description <span className="hint">What it is, key specs, what's in the box.</span>
          </label>
          <textarea {...fieldProps("description")} defaultValue={initial.description} />
          {errorFor("description")}
        </div>
        <div className="field">
          <label htmlFor="specs">
            Specifications{" "}
            <span className="hint">Optional. One per line as Label: value, for example Power: 1000 W. Shown as a table on the product page.</span>
          </label>
          <textarea {...fieldProps("specs")} defaultValue={initial.specs} rows={6} placeholder={"Power: 1000 W\nFrequency response: 45 Hz to 20 kHz\nWeight: 18 kg"} />
          {errorFor("specs")}
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="productType">
              Product type <span className="hint">For example "Line array speaker". Pick a past one or type a new one.</span>
            </label>
            <input type="text" {...fieldProps("productType")} list="product-types" defaultValue={initial.productType} />
            <datalist id="product-types">
              {productTypes.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
            {errorFor("productType")}
          </div>
          <div className="field">
            <label htmlFor="sku">
              SKU / model code <span className="hint">Optional. Must be unique.</span>
            </label>
            <input type="text" {...fieldProps("sku")} defaultValue={initial.sku} />
            {errorFor("sku")}
          </div>
        </div>
      </section>

      <section className="card">
        <h2>Price and stock</h2>
        <div className="field-row">
          <div className="field">
            <label htmlFor="price">
              Price ({currency}) <span className="hint">Numbers only, e.g. 250000</span>
            </label>
            <input type="text" inputMode="decimal" {...fieldProps("price")} defaultValue={initial.price} required />
            {errorFor("price")}
          </div>
          <div className="field">
            <label htmlFor="compareAtPrice">
              Old price ({currency}) <span className="hint">Optional. Shown crossed out to show a discount.</span>
            </label>
            <input type="text" inputMode="decimal" {...fieldProps("compareAtPrice")} defaultValue={initial.compareAtPrice} />
            {errorFor("compareAtPrice")}
          </div>
          <div className="field">
            <label htmlFor="stock">
              In stock <span className="hint">{stockFromOptions ? "Total of the options below. Change stock in Options." : "How many you have."}</span>
            </label>
            <input type="number" min={0} step={1} {...fieldProps("stock")} defaultValue={initial.stock} readOnly={stockFromOptions} />
            {errorFor("stock")}
          </div>
        </div>
      </section>

      <section className="card">
        <h2>Brand and series</h2>
        <fieldset>
          <legend>Where is it from?</legend>
          <label className="choice">
            <input type="radio" name="source" value="OFFICIAL" defaultChecked={initial.source === "OFFICIAL"} />
            {sourceLabels.official} – from an official store or distributor
          </label>
          <label className="choice">
            <input type="radio" name="source" value="NON_OFFICIAL" defaultChecked={initial.source === "NON_OFFICIAL"} />
            {sourceLabels.nonOfficial} – not from official stores <span className="hint">(brand is optional)</span>
          </label>
        </fieldset>
        <div className="field-row">
          <div className="field">
            <label htmlFor="brandId">Brand</label>
            <select {...fieldProps("brandId")} value={brandId} onChange={(e) => setBrandId(e.target.value)}>
              <option value="">No brand</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            {errorFor("brandId")}
          </div>
          <div className="field">
            <label htmlFor="seriesId">Series</label>
            <select {...fieldProps("seriesId")} defaultValue={initial.seriesId} key={brandId}>
              <option value="">No series</option>
              {visibleSeries.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.brandName ? `${s.brandName} – ${s.name}` : s.name}
                </option>
              ))}
            </select>
            {errorFor("seriesId")}
          </div>
        </div>
        {brands.length === 0 && (
          <p className="muted">
            No brands yet. <a href="/admin/brands">Add brands</a> first, or save without one.
          </p>
        )}
      </section>

      <section className="card">
        <h2>Categories</h2>
        <p className="card-note">Tick every category this product should appear in.</p>
        <div className="field">
          <label htmlFor="category-filter">Find a category</label>
          <input
            id="category-filter"
            type="search"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            placeholder="Type to filter, e.g. touring"
          />
        </div>
        <fieldset>
          <legend>Categories</legend>
          <div className="category-picker">
            {categories.map((c) => {
              const hidden = filterText && !c.path.toLowerCase().includes(filterText);
              return (
                <label
                  key={c.id}
                  className="choice"
                  style={{ paddingLeft: filterText ? 0 : c.depth * 22, display: hidden ? "none" : undefined }}
                >
                  <input type="checkbox" name="categoryIds" value={c.id} defaultChecked={initial.categoryIds.includes(c.id)} />
                  <span>
                    {filterText ? c.path : c.name}
                    <span className="visually-hidden">{filterText ? "" : ` (${c.path})`}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      </section>

      {!withImages && photosLater && (
        <p className="notice notice-info">
          You can add photos on the next page, after you save the product.
        </p>
      )}

      {withImages && (
        <section className="card">
          <h2>Photos</h2>
          <div className="field">
            <label htmlFor="images">
              Add photos <span className="hint">You can pick several at once. JPG, PNG or WebP, up to 10 MB each. The first one is the main photo; you can reorder them after saving.</span>
            </label>
            <input id="images" name="images" type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" multiple />
          </div>
        </section>
      )}

      <section className="card">
        <h2>Visibility</h2>
        <fieldset>
          <legend>Status</legend>
          <label className="choice">
            <input type="radio" name="status" value="DRAFT" defaultChecked={initial.status === "DRAFT"} />
            Draft – only visible here in the admin
          </label>
          <label className="choice">
            <input type="radio" name="status" value="PUBLISHED" defaultChecked={initial.status === "PUBLISHED"} />
            Published – visible in the shop
          </label>
        </fieldset>
        <label className="choice">
          <input type="checkbox" name="featured" defaultChecked={initial.featured} />
          Feature this product on the home page
        </label>
        <div className="field" style={{ marginTop: 16 }}>
          <label htmlFor="slug">
            Web address <span className="hint">Optional. Made from the name if left empty, e.g. "jbl-vrx932la".</span>
          </label>
          <input type="text" {...fieldProps("slug")} defaultValue={initial.slug} />
          {errorFor("slug")}
        </div>
      </section>

      <details className="card accordion product-more">
        <summary>More settings</summary>
        <div className="accordion-body">
          <input type="hidden" name="discountableShown" value="1" />
          <label className="choice">
            <input type="checkbox" name="discountable" defaultChecked={initial.discountable} />
            Discount codes apply to this product
          </label>
          <p className="hint">Untick to leave this product out of every discount code. Only matters while discount codes are on in Settings.</p>
          <div className="field" style={{ marginTop: 16 }}>
            <label htmlFor="lowStockAlert">
              Low stock alert <span className="hint">Optional. Email the shop when stock falls to this many or fewer. Empty = the shop&apos;s level in Settings. 0 = no alert.</span>
            </label>
            <input type="number" min={0} max={10000} inputMode="numeric" className="input-short" {...fieldProps("lowStockAlert")} defaultValue={initial.lowStockAlert} />
            {errorFor("lowStockAlert")}
          </div>
        </div>
      </details>

      <div className="actions">
        <SubmitButton className="btn btn-primary">
          {submitLabel}
        </SubmitButton>
        <a className="btn" href="/admin/products">
          Cancel
        </a>
      </div>
    </form>
  );
}
