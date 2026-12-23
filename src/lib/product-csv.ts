import "server-only";
import { cleanSpecs } from "./specs";
import { syncProductStock } from "./variants";
import { getCategoryList } from "./categories";
import { parseCsv, toCsv } from "./csv";
import { db } from "./db";
import { parseAmount, toInputAmount } from "./money";
import { slugify } from "./slug";
import { uniqueSlug } from "./unique-slug";

/**
 * Columns of the product spreadsheet, in order. Prices are in the shop's currency
 * (e.g. 150000 or 150000.50). Categories are full paths like "Speakers > Active > Touring",
 * several separated by "|". Source is "official" or "non-official".
 */
export const COLUMNS = ["sku", "name", "status", "source", "brand", "series", "type", "price", "compare_at_price", "stock", "featured", "categories", "description", "specs"] as const;
type Col = (typeof COLUMNS)[number];

export async function exportProductsCsv(): Promise<string> {
  const [products, categories] = await Promise.all([
    db.product.findMany({
      orderBy: { name: "asc" },
      include: { brand: { select: { name: true } }, series: { select: { name: true } }, categories: { select: { categoryId: true } } },
    }),
    getCategoryList(),
  ]);
  const pathOf = new Map(categories.map((c) => [c.id, c.path.replace(/ › /g, " > ")]));
  const rows: unknown[][] = [[...COLUMNS]];
  for (const p of products) {
    rows.push([
      p.sku ?? "",
      p.name,
      p.status === "PUBLISHED" ? "published" : "draft",
      p.source === "NON_OFFICIAL" ? "non-official" : "official",
      p.brand?.name ?? "",
      p.series?.name ?? "",
      p.productType ?? "",
      toInputAmount(p.price),
      toInputAmount(p.compareAtPrice),
      p.stock,
      p.featured ? "yes" : "no",
      p.categories.map((c) => pathOf.get(c.categoryId)).filter(Boolean).join(" | "),
      p.description ?? "",
      p.specs ?? "",
    ]);
  }
  return toCsv(rows);
}

export type ImportRowResult = { line: number; name: string; action: "create" | "update" | "error"; message?: string };
export type ImportReport = { rows: ImportRowResult[]; created: number; updated: number; failed: number; newBrands: string[]; newSeries: string[] };

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
/** Undo the ' that the export adds in front of cells starting with = + - @. */
const clean = (s: string | undefined) => (s ?? "").trim().replace(/^'(?=[=+\-@])/, "");

/**
 * Check (and, when `apply` is true, save) a product spreadsheet.
 * Rows with a SKU that already exists update that product; other rows create new products.
 * Each row is handled on its own: a bad row is reported and skipped.
 */
export async function importProductsCsv(text: string, apply: boolean): Promise<ImportReport> {
  const table = parseCsv(text);
  const report: ImportReport = { rows: [], created: 0, updated: 0, failed: 0, newBrands: [], newSeries: [] };
  if (table.length < 2) {
    report.rows.push({ line: 1, name: "", action: "error", message: "The file has no product rows." });
    report.failed = 1;
    return report;
  }
  const header = table[0].map((h) => norm(h).replace(/[\s-]+/g, "_"));
  const idx = Object.fromEntries(COLUMNS.map((c) => [c, header.indexOf(c)])) as Record<Col, number>;
  if (idx.name < 0 || idx.price < 0) {
    report.rows.push({ line: 1, name: "", action: "error", message: 'The first row must name the columns, including "name" and "price". Download the template to see them.' });
    report.failed = 1;
    return report;
  }
  if (table.length > 2001) {
    report.rows.push({ line: 1, name: "", action: "error", message: "Please import at most 2,000 products at a time." });
    report.failed = 1;
    return report;
  }

  const [categories, brands, series] = await Promise.all([getCategoryList(), db.brand.findMany(), db.series.findMany()]);
  const catByKey = new Map<string, string>();
  for (const c of categories) {
    catByKey.set(norm(c.path.replace(/ › /g, " > ")), c.id);
    catByKey.set(norm(c.slug), c.id);
  }
  const brandByName = new Map(brands.map((b) => [norm(b.name), b.id as string | null]));
  const seriesByName = new Map(series.map((s) => [norm(s.name), { id: s.id as string | null, brandId: s.brandId }]));
  const seenSkus = new Set<string>();

  for (let r = 1; r < table.length; r++) {
    const row = table[r];
    const get = (c: Col) => (idx[c] >= 0 ? clean(row[idx[c]]) : "");
    const line = r + 1;
    const name = get("name");
    const fail = (message: string) => {
      report.rows.push({ line, name, action: "error", message });
      report.failed++;
    };
    if (!name) {
      fail("Name is empty.");
      continue;
    }
    if (name.length > 200) {
      fail("Name is longer than 200 characters.");
      continue;
    }
    const price = parseAmount(get("price"));
    if (price === null || Number.isNaN(price)) {
      fail(`Price "${get("price")}" isn't a number.`);
      continue;
    }
    const compareAtPrice = parseAmount(get("compare_at_price"));
    if (Number.isNaN(compareAtPrice)) {
      fail(`Compare-at price "${get("compare_at_price")}" isn't a number.`);
      continue;
    }
    const stockText = get("stock");
    const stock = stockText === "" ? 0 : Number(stockText);
    if (!Number.isInteger(stock) || stock < 0) {
      fail(`Stock "${stockText}" must be a whole number, 0 or more.`);
      continue;
    }
    const statusText = norm(get("status") || "draft");
    if (!["draft", "published"].includes(statusText)) {
      fail('Status must be "draft" or "published".');
      continue;
    }
    const sourceText = norm(get("source") || "official").replace(/[\s_]+/g, "-");
    const source = ["non-official", "nonofficial", "black-market", "unofficial"].includes(sourceText) ? "NON_OFFICIAL" : sourceText === "official" ? "OFFICIAL" : null;
    if (!source) {
      fail('Source must be "official" or "non-official".');
      continue;
    }
    const categoryIds: string[] = [];
    let badCat = "";
    for (const part of get("categories").split("|").map((s) => s.trim()).filter(Boolean)) {
      const id = catByKey.get(norm(part.replace(/\s*›\s*/g, " > ").replace(/\s*>\s*/g, " > ")));
      if (id) categoryIds.push(id);
      else badCat = part;
    }
    if (badCat) {
      fail(`Category "${badCat}" doesn't exist. Use the full path, like "Speakers > Active > Touring".`);
      continue;
    }
    const sku = get("sku").slice(0, 80) || null;
    if (sku) {
      if (seenSkus.has(sku)) {
        fail(`SKU ${sku} appears twice in the file.`);
        continue;
      }
      seenSkus.add(sku);
    }

    // Brand and series: matched by name; new ones are created.
    const brandName = get("brand").slice(0, 120);
    let brandId: string | null = null;
    if (brandName) {
      if (!brandByName.has(norm(brandName))) {
        report.newBrands.push(brandName);
        brandByName.set(norm(brandName), null);
      }
      brandId = brandByName.get(norm(brandName)) ?? null;
    }
    const seriesName = get("series").slice(0, 120);
    let seriesId: string | null = null;
    if (seriesName) {
      const found = seriesByName.get(norm(seriesName));
      if (found?.brandId && brandId && found.brandId !== brandId) {
        fail(`Series "${seriesName}" belongs to a different brand.`);
        continue;
      }
      if (!found) {
        report.newSeries.push(seriesName);
        seriesByName.set(norm(seriesName), { id: null, brandId });
      }
      seriesId = found?.id ?? null;
    }

    const existing = sku ? await db.product.findUnique({ where: { sku }, select: { id: true } }) : null;
    report.rows.push({ line, name, action: existing ? "update" : "create" });
    if (existing) report.updated++;
    else report.created++;
    if (!apply) continue;

    // Create missing brand / series now that the row is known to be good.
    if (brandName && !brandId) {
      const b = await db.brand.create({ data: { name: brandName, slug: await uniqueSlug(brandName, async (s) => !!(await db.brand.findUnique({ where: { slug: s } }))) } });
      brandId = b.id;
      brandByName.set(norm(brandName), b.id);
    }
    if (seriesName && !seriesId) {
      const s = await db.series.create({
        data: { name: seriesName, brandId, slug: await uniqueSlug(seriesName, async (x) => !!(await db.series.findUnique({ where: { slug: x } }))) },
      });
      seriesId = s.id;
      seriesByName.set(norm(seriesName), { id: s.id, brandId });
    }
    // Only columns that are in the file are changed on an existing product.
    const has = (c: Col) => idx[c] >= 0;
    const data = {
      name,
      price,
      ...(has("sku") ? { sku } : {}),
      ...(has("description") ? { description: get("description").slice(0, 20000) || null } : {}),
      ...(has("specs") ? { specs: cleanSpecs(get("specs")).slice(0, 5000) || null } : {}),
      ...(has("type") ? { productType: get("type").slice(0, 120) || null } : {}),
      ...(has("brand") ? { brandId } : {}),
      ...(has("series") ? { seriesId } : {}),
      ...(has("compare_at_price") ? { compareAtPrice } : {}),
      ...(has("stock") ? { stock } : {}),
      ...(has("status") ? { status: statusText === "published" ? "PUBLISHED" : "DRAFT" } : {}),
      ...(has("featured") ? { featured: ["yes", "y", "true", "1"].includes(norm(get("featured"))) } : {}),
      ...(has("source") ? { source } : {}),
    };
    const catLinks = { create: [...new Set(categoryIds)].map((categoryId) => ({ categoryId })) };
    if (existing) {
      await db.$transaction([
        ...(has("categories") ? [db.productCategory.deleteMany({ where: { productId: existing.id } })] : []),
        db.product.update({ where: { id: existing.id }, data: { ...data, ...(has("categories") ? { categories: catLinks } : {}) } }),
      ]);
      // A product with options keeps its stock as their total, whatever the stock column says.
      await syncProductStock(db, existing.id);
    } else {
      const slug = await uniqueSlug(slugify(name), async (s) => !!(await db.product.findUnique({ where: { slug: s } })));
      await db.product.create({ data: { ...data, slug, categories: catLinks } });
    }
  }
  return report;
}

export function templateCsv(): string {
  return toCsv([
    [...COLUMNS],
    ["JBL-EON715", "JBL EON715 powered speaker", "draft", "official", "JBL", "EON", "Powered PA speaker", "650000", "", "4", "no", "Speakers > Active > Portable", "15-inch powered speaker with Bluetooth.", "Power: 1300 W ; Woofer: 15 in ; Weight: 17.5 kg"],
    ["", "Line array top (non-official)", "draft", "non-official", "", "", "Line array speaker", "420000", "", "2", "no", "Speakers", "", ""],
  ]);
}
