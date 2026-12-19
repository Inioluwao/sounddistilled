import { db } from "@/lib/db";
import { getCategoryList } from "@/lib/categories";

/** Lists the product form needs: brands, series, categories and past product types. */
export async function getProductFormOptions() {
  const [brands, series, categories, types] = await Promise.all([
    db.brand.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.series.findMany({ orderBy: [{ brand: { name: "asc" } }, { name: "asc" }], include: { brand: true } }),
    getCategoryList(),
    db.product.findMany({
      where: { productType: { not: null } },
      distinct: ["productType"],
      select: { productType: true },
      orderBy: { productType: "asc" },
    }),
  ]);
  return {
    brands,
    series: series.map((s) => ({ id: s.id, name: s.name, brandId: s.brandId, brandName: s.brand?.name ?? null })),
    categories: categories.map((c) => ({ id: c.id, name: c.name, depth: c.depth, path: c.path })),
    productTypes: types.map((t) => t.productType!).filter(Boolean),
  };
}
