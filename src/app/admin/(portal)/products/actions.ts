"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireProductAccess } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { db } from "@/lib/db";
import { checkLowStock } from "@/lib/low-stock";
import { checkImage, DIRECT_UPLOAD_PATH, filesFrom, imageKey } from "@/lib/images";
import { parseAmount } from "@/lib/money";
import { slugify } from "@/lib/slug";
import { getStorage } from "@/lib/storage";
import { isBlobUrlFor } from "@/lib/storage/blob";
import { uniqueSlug } from "@/lib/unique-slug";
import { syncProductStock } from "@/lib/variants";

export type ProductFormState = {
  errors?: Partial<Record<string, string>>;
  message?: string;
  saved?: boolean;
};

const productSchema = z.object({
  name: z.string().trim().min(1, "Please enter the product name.").max(200),
  slug: z.string().trim().max(100).optional(),
  sku: z.string().trim().max(80).optional(),
  description: z.string().trim().max(20000).optional(),
  specs: z.string().trim().max(5000).optional(),
  productType: z.string().trim().max(120).optional(),
  brandId: z.string().optional(),
  seriesId: z.string().optional(),
  status: z.enum(["DRAFT", "PUBLISHED"]),
  featured: z.boolean(),
  source: z.enum(["OFFICIAL", "NON_OFFICIAL"]),
  stock: z.number({ error: "Stock must be a whole number." }).int("Stock must be a whole number.").min(0, "Stock can't be below 0."),
});

import { cleanSpecs } from "@/lib/specs";

const empty = (v: string | undefined) => (v && v.length > 0 ? v : null);

/** Read and check the product fields shared by create and edit. */
async function readProduct(formData: FormData, productId?: string) {
  const errors: Record<string, string> = {};
  const stockText = String(formData.get("stock") ?? "").trim();
  const parsed = productSchema.safeParse({
    name: String(formData.get("name") ?? ""),
    slug: String(formData.get("slug") ?? ""),
    sku: String(formData.get("sku") ?? ""),
    description: String(formData.get("description") ?? ""),
    specs: String(formData.get("specs") ?? ""),
    productType: String(formData.get("productType") ?? ""),
    brandId: String(formData.get("brandId") ?? ""),
    seriesId: String(formData.get("seriesId") ?? ""),
    status: formData.get("status") === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
    featured: formData.get("featured") === "on",
    source: formData.get("source") === "NON_OFFICIAL" ? "NON_OFFICIAL" : "OFFICIAL",
    stock: stockText === "" ? 0 : Number(stockText),
  });
  if (!parsed.success) {
    for (const issue of parsed.error.issues) errors[String(issue.path[0])] ??= issue.message;
  }

  const alertText = String(formData.get("lowStockAlert") ?? "").trim();
  const lowStockAlert = alertText === "" ? null : Number(alertText);
  if (lowStockAlert !== null && (!Number.isInteger(lowStockAlert) || lowStockAlert < 0 || lowStockAlert > 10000)) errors.lowStockAlert = "Enter a whole number, or leave it empty.";

  const price = parseAmount(formData.get("price"));
  if (price === null || Number.isNaN(price)) errors.price = "Enter a price, for example 150000 or 150000.50.";
  const compareAtPrice = parseAmount(formData.get("compareAtPrice"));
  if (Number.isNaN(compareAtPrice)) errors.compareAtPrice = "Enter an amount, or leave it empty.";

  if (!parsed.success || Object.keys(errors).length) return { errors } as const;
  const data = parsed.data;

  // Brand and series must exist, and a series must belong to the chosen brand.
  let brandId = empty(data.brandId);
  const seriesId = empty(data.seriesId);
  if (brandId && !(await db.brand.findUnique({ where: { id: brandId } }))) errors.brandId = "Choose a brand from the list.";
  if (seriesId) {
    const series = await db.series.findUnique({ where: { id: seriesId } });
    if (!series) errors.seriesId = "Choose a series from the list.";
    else if (series.brandId && brandId && series.brandId !== brandId)
      errors.seriesId = "That series belongs to a different brand.";
    else if (series.brandId && !brandId) brandId = series.brandId;
  }

  const sku = empty(data.sku);
  if (sku) {
    const clash = await db.product.findFirst({ where: { sku, NOT: productId ? { id: productId } : undefined } });
    if (clash) errors.sku = `Another product ("${clash.name}") already uses this SKU.`;
  }

  const wantedSlug = slugify(data.slug || data.name);
  if (data.slug && !wantedSlug) errors.slug = "Use letters and numbers in the web address.";
  if (Object.keys(errors).length) return { errors } as const;

  const slug = await uniqueSlug(wantedSlug, async (s) =>
    Boolean(await db.product.findFirst({ where: { slug: s, NOT: productId ? { id: productId } : undefined } })),
  );

  const categoryIds = formData.getAll("categoryIds").map(String).filter(Boolean);
  const validCategories = await db.category.findMany({ where: { id: { in: categoryIds } }, select: { id: true } });

  return {
    data: {
      name: data.name,
      slug,
      sku,
      description: empty(data.description),
      specs: empty(cleanSpecs(data.specs ?? "")),
      productType: empty(data.productType),
      brandId,
      seriesId,
      status: data.status,
      featured: data.featured,
      // Unticked boxes aren't sent; forms from before day 7 had no box, so only an explicit hidden marker turns it off.
      discountable: formData.get("discountable") === "on" || formData.get("discountableShown") !== "1",
      lowStockAlert,
      source: data.source,
      stock: data.stock,
      price: price as number,
      compareAtPrice,
    },
    categoryIds: validCategories.map((c) => c.id),
  } as const;
}

/** Save uploaded images after the existing ones. Returns messages for files that were skipped. */
async function saveImages(productId: string, files: File[]): Promise<string[]> {
  const problems: string[] = [];
  if (!files.length) return problems;
  const storage = getStorage();
  const last = await db.productImage.findFirst({ where: { productId }, orderBy: { sortOrder: "desc" } });
  let order = last ? last.sortOrder + 1 : 0;
  for (const file of files) {
    const checked = await checkImage(file);
    if ("error" in checked) {
      problems.push(checked.error);
      continue;
    }
    const stored = await storage.save(imageKey(productId, checked.ext), checked.data, checked.type);
    await db.productImage.create({
      data: { productId, storageKey: stored.key, url: stored.url, sortOrder: order++ },
    });
  }
  return problems;
}

export async function createProduct(_prev: ProductFormState, formData: FormData): Promise<ProductFormState> {
  const me = await requireProductAccess();
  const result = await readProduct(formData);
  if ("errors" in result) return { errors: result.errors, message: "Please fix the highlighted fields." };

  const product = await db.product.create({
    data: {
      ...result.data,
      categories: { create: result.categoryIds.map((categoryId) => ({ categoryId })) },
    },
  });
  const problems = await saveImages(product.id, filesFrom(formData, "images"));
  await logActivity(me, `Added product "${product.name}"`, `/admin/products/${product.id}`);
  revalidatePath("/admin/products");
  redirect(`/admin/products/${product.id}?msg=product-created${problems.length ? "&skipped=" + problems.length : ""}`);
}

export async function updateProduct(productId: string, _prev: ProductFormState, formData: FormData): Promise<ProductFormState> {
  const me = await requireProductAccess();
  const existing = await db.product.findUnique({ where: { id: productId } });
  if (!existing) return { message: "This product no longer exists." };
  const result = await readProduct(formData, productId);
  if ("errors" in result) return { errors: result.errors, message: "Please fix the highlighted fields." };

  await db.$transaction([
    db.productCategory.deleteMany({ where: { productId } }),
    db.product.update({
      where: { id: productId },
      data: { ...result.data, categories: { create: result.categoryIds.map((categoryId) => ({ categoryId })) } },
    }),
  ]);
  // With options, stock is set per option; the product keeps their total.
  await syncProductStock(db, productId);
  await checkLowStock([productId]);
  const priceNote = result.data.price !== existing.price ? " (price changed)" : "";
  const statusNote = result.data.status !== existing.status ? ` (${result.data.status === "PUBLISHED" ? "published" : "moved to draft"})` : "";
  await logActivity(me, `Edited product "${result.data.name}"${priceNote}${statusNote}`, `/admin/products/${productId}`);
  revalidatePath("/admin/products");
  revalidatePath(`/admin/products/${productId}`);
  return { saved: true, message: "Changes saved." };
}

export async function deleteProduct(productId: string) {
  const me = await requireProductAccess();
  const images = await db.productImage.findMany({ where: { productId } });
  const gone = await db.product.findUnique({ where: { id: productId }, select: { name: true } });
  if (gone) await logActivity(me, `Deleted product "${gone.name}"`);
  await db.product.delete({ where: { id: productId } }).catch(() => null);
  const storage = getStorage();
  await Promise.all(images.map((img) => storage.delete(img.storageKey).catch(() => undefined)));
  revalidatePath("/admin/products");
  redirect("/admin/products?msg=product-deleted");
}

/* ---------- Images ---------- */

export type ImageActionResult = { ok: boolean; problems?: string[] };

export async function uploadProductImages(productId: string, formData: FormData): Promise<ImageActionResult> {
  await requireProductAccess();
  if (!(await db.product.findUnique({ where: { id: productId } }))) return { ok: false, problems: ["Product not found."] };
  const problems = await saveImages(productId, filesFrom(formData, "images"));
  revalidatePath(`/admin/products/${productId}`);
  revalidatePath("/admin/products");
  return { ok: problems.length === 0, problems };
}

/**
 * Link photos the browser uploaded straight to Vercel Blob to the product.
 * Only accepts blob URLs at this product's photo path.
 */
export async function attachUploadedImages(
  productId: string,
  uploads: { url: string; pathname: string }[],
): Promise<ImageActionResult> {
  await requireProductAccess();
  if (!(await db.product.findUnique({ where: { id: productId } }))) return { ok: false, problems: ["Product not found."] };
  const valid = uploads.filter((u) => {
    const match = DIRECT_UPLOAD_PATH.exec(u.pathname);
    return match && match[1] === productId && isBlobUrlFor(u.url, u.pathname);
  });
  const last = await db.productImage.findFirst({ where: { productId }, orderBy: { sortOrder: "desc" } });
  let order = last ? last.sortOrder + 1 : 0;
  for (const u of valid) {
    const exists = await db.productImage.findFirst({ where: { productId, url: u.url } });
    if (!exists) await db.productImage.create({ data: { productId, storageKey: u.url, url: u.url, sortOrder: order++ } });
  }
  revalidatePath(`/admin/products/${productId}`);
  revalidatePath("/admin/products");
  const skipped = uploads.length - valid.length;
  return skipped ? { ok: false, problems: [`${skipped} photo${skipped === 1 ? " was" : "s were"} not added.`] } : { ok: true };
}

/** Save a new order. `orderedIds[0]` becomes the main image. */
export async function reorderProductImages(productId: string, orderedIds: string[]): Promise<ImageActionResult> {
  await requireProductAccess();
  const images = await db.productImage.findMany({ where: { productId }, select: { id: true } });
  const known = new Set(images.map((i) => i.id));
  if (orderedIds.length !== known.size || !orderedIds.every((id) => known.has(id))) {
    return { ok: false, problems: ["The photo list changed. Reload the page and try again."] };
  }
  await db.$transaction(
    orderedIds.map((id, index) => db.productImage.update({ where: { id }, data: { sortOrder: index } })),
  );
  revalidatePath(`/admin/products/${productId}`);
  revalidatePath("/admin/products");
  return { ok: true };
}

export async function updateImageAlt(productId: string, imageId: string, alt: string): Promise<ImageActionResult> {
  await requireProductAccess();
  await db.productImage.updateMany({
    where: { id: imageId, productId },
    data: { alt: alt.trim().slice(0, 300) || null },
  });
  revalidatePath(`/admin/products/${productId}`);
  return { ok: true };
}

export async function deleteProductImage(productId: string, imageId: string): Promise<ImageActionResult> {
  await requireProductAccess();
  const image = await db.productImage.findFirst({ where: { id: imageId, productId } });
  if (!image) return { ok: true };
  await db.productImage.delete({ where: { id: image.id } });
  await getStorage().delete(image.storageKey).catch(() => undefined);
  // Close the gap so positions stay 0, 1, 2, ...
  const rest = await db.productImage.findMany({ where: { productId }, orderBy: { sortOrder: "asc" } });
  await db.$transaction(rest.map((img, index) => db.productImage.update({ where: { id: img.id }, data: { sortOrder: index } })));
  revalidatePath(`/admin/products/${productId}`);
  revalidatePath("/admin/products");
  return { ok: true };
}

/* ---------- Location prices ---------- */

export async function saveRegionPrices(productId: string, formData: FormData) {
  await requireProductAccess();
  const regions = await db.region.findMany({ select: { id: true } });
  const upserts: { regionId: string; price: number }[] = [];
  const removals: string[] = [];
  for (const region of regions) {
    const field = `price_${region.id}`;
    if (!formData.has(field)) continue;
    const amount = parseAmount(formData.get(field));
    if (Number.isNaN(amount)) redirect(`/admin/products/${productId}?error=bad-price#location-prices`);
    if (amount === null) removals.push(region.id);
    else upserts.push({ regionId: region.id, price: amount });
  }
  await db.$transaction([
    db.productRegionPrice.deleteMany({ where: { productId, regionId: { in: removals } } }),
    ...upserts.map(({ regionId, price }) =>
      db.productRegionPrice.upsert({
        where: { productId_regionId: { productId, regionId } },
        update: { price },
        create: { productId, regionId, price },
      }),
    ),
  ]);
  revalidatePath(`/admin/products/${productId}`);
  redirect(`/admin/products/${productId}?msg=prices-saved#location-prices`);
}

/* ---------- Many products at once ---------- */

/** Publish, move to draft or delete the ticked products on the Products list. */
export async function bulkProducts(action: "publish" | "draft" | "delete", formData: FormData) {
  const me = await requireProductAccess();
  const ids = formData.getAll("ids").map(String).filter(Boolean).slice(0, 500);
  const backTo = String(formData.get("back") ?? "");
  // Return to the same filtered page; only a query string on this page is accepted.
  const query = backTo.startsWith("?") ? new URLSearchParams(backTo.slice(1)) : new URLSearchParams();
  query.delete("msg");
  query.delete("error");
  const done = (key: string, kind: "msg" | "error" = "msg"): never => {
    query.set(kind, key);
    redirect(`/admin/products?${query.toString()}`);
  };
  if (!ids.length) done("none-selected", "error");
  if (action === "delete") {
    const images = await db.productImage.findMany({ where: { productId: { in: ids } } });
    await db.product.deleteMany({ where: { id: { in: ids } } });
    const storage = getStorage();
    await Promise.all(images.map((img) => storage.delete(img.storageKey).catch(() => undefined)));
  } else {
    await db.product.updateMany({ where: { id: { in: ids } }, data: { status: action === "publish" ? "PUBLISHED" : "DRAFT" } });
  }
  await logActivity(me, `${action === "delete" ? "Deleted" : action === "publish" ? "Published" : "Moved to draft"} ${ids.length} product${ids.length === 1 ? "" : "s"}`, "/admin/products");
  revalidatePath("/admin/products");
  revalidatePath("/shop", "layout");
  done(action === "delete" ? "bulk-deleted" : action === "publish" ? "bulk-published" : "bulk-drafted");
}

/** Copy a product (details, categories and location prices; not photos or SKU) as a new draft. */
export async function duplicateProduct(productId: string) {
  const me = await requireProductAccess();
  const p = await db.product.findUnique({ where: { id: productId }, include: { categories: true, regionPrices: true, variants: { orderBy: { sortOrder: "asc" } } } });
  if (!p) redirect("/admin/products?error=not-found");
  const name = `${p!.name} (copy)`.slice(0, 200);
  const slug = await uniqueSlug(name, async (s) => Boolean(await db.product.findUnique({ where: { slug: s }, select: { id: true } })));
  const copy = await db.product.create({
    data: {
      name,
      slug,
      description: p!.description,
      specs: p!.specs,
      productType: p!.productType,
      brandId: p!.brandId,
      seriesId: p!.seriesId,
      price: p!.price,
      compareAtPrice: p!.compareAtPrice,
      stock: p!.stock,
      status: "DRAFT",
      featured: false,
      source: p!.source,
      categories: { create: p!.categories.map((c) => ({ categoryId: c.categoryId })) },
      regionPrices: { create: p!.regionPrices.map((r) => ({ regionId: r.regionId, price: r.price })) },
      variants: { create: p!.variants.map((v) => ({ name: v.name, price: v.price, stock: v.stock, sortOrder: v.sortOrder })) },
    },
  });
  await logActivity(me, `Copied product "${p!.name}"`, `/admin/products/${copy.id}`);
  revalidatePath("/admin/products");
  redirect(`/admin/products/${copy.id}?msg=product-duplicated`);
}

/* ---------- Options (variants) ---------- */

const MAX_VARIANTS = 50;

/** Save the Options table on a product: edit or remove existing options, add new ones from the empty rows. */
export async function saveVariants(productId: string, formData: FormData) {
  const me = await requireProductAccess();
  const product = await db.product.findUnique({ where: { id: productId }, select: { id: true, name: true, variants: { select: { id: true } } } });
  if (!product) redirect("/admin/products?error=not-found");
  const fail = (error: string): never => redirect(`/admin/products/${productId}?error=${error}#options`);
  type Row = { id?: string; name: string; sku: string | null; price: number | null; stock: number; sortOrder: number; lowStockAlert: number | null };
  const rows: Row[] = [];
  const removals: string[] = [];
  const read = (prefix: string, sortOrder: number, id?: string) => {
    const name = String(formData.get(`${prefix}_name`) ?? "").trim().slice(0, 120);
    const sku = String(formData.get(`${prefix}_sku`) ?? "").trim().slice(0, 80) || null;
    const priceText = String(formData.get(`${prefix}_price`) ?? "").trim();
    const stockText = String(formData.get(`${prefix}_stock`) ?? "").trim();
    const alertText = String(formData.get(`${prefix}_alert`) ?? "").trim();
    if (!id && !name && !sku && !priceText && !stockText) return; // empty new row
    const lowStockAlert = alertText === "" ? null : Number(alertText);
    if (lowStockAlert !== null && (!Number.isInteger(lowStockAlert) || lowStockAlert < 0)) fail("option-stock");
    if (!name) fail("option-name");
    const price = parseAmount(priceText);
    if (Number.isNaN(price)) fail("bad-price");
    const stock = stockText === "" ? 0 : Number(stockText);
    if (!Number.isInteger(stock) || stock < 0) fail("option-stock");
    rows.push({ id, name, sku, price, stock, sortOrder, lowStockAlert });
  };
  product!.variants.forEach((v, i) => {
    if (formData.get(`v_${v.id}_remove`) === "on") removals.push(v.id);
    else read(`v_${v.id}`, Number(formData.get(`v_${v.id}_order`) ?? i) || i, v.id);
  });
  for (let n = 0; n < 5; n++) read(`new_${n}`, 1000 + n);
  if (rows.length > MAX_VARIANTS) fail("too-many-options");
  // SKUs must be unique among options and must not clash with another product's SKU.
  const skus = rows.map((r) => r.sku).filter((s): s is string => Boolean(s));
  if (new Set(skus).size !== skus.length) fail("option-sku");
  if (skus.length) {
    const clashV = await db.productVariant.findFirst({ where: { sku: { in: skus }, NOT: { id: { in: rows.map((r) => r.id).filter((x): x is string => Boolean(x)) } } } });
    const clashP = await db.product.findFirst({ where: { sku: { in: skus } } });
    if (clashV || clashP) fail("option-sku");
  }
  rows.sort((a, b) => a.sortOrder - b.sortOrder).forEach((r, i) => (r.sortOrder = i));
  await db.$transaction(async (tx) => {
    if (removals.length) await tx.productVariant.deleteMany({ where: { productId, id: { in: removals } } });
    for (const r of rows) {
      const data = { name: r.name, sku: r.sku, price: r.price, stock: r.stock, sortOrder: r.sortOrder, lowStockAlert: r.lowStockAlert };
      if (r.id) await tx.productVariant.update({ where: { id: r.id }, data });
      else await tx.productVariant.create({ data: { ...data, productId } });
    }
    await syncProductStock(tx, productId);
  });
  await checkLowStock([productId]);
  await logActivity(me, `Changed the options of "${product!.name}"`, `/admin/products/${productId}`);
  revalidatePath(`/admin/products/${productId}`);
  redirect(`/admin/products/${productId}?msg=options-saved#options`);
}
