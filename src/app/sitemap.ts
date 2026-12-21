import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { SERVICES } from "@/lib/site-content";
import { absoluteUrl } from "@/lib/site-url";
import { PUBLISHED } from "@/lib/storefront";

export const dynamic = "force-dynamic";

/** Pages search engines should know about: shop, categories, published products and services. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, categories] = await Promise.all([
    db.product.findMany({ where: PUBLISHED, select: { slug: true, updatedAt: true } }),
    db.category.findMany({ select: { slug: true, updatedAt: true } }),
  ]);
  return [
    { url: absoluteUrl("/"), changeFrequency: "weekly", priority: 1 },
    { url: absoluteUrl("/shop"), changeFrequency: "daily", priority: 0.9 },
    { url: absoluteUrl("/shop/brands"), changeFrequency: "weekly", priority: 0.6 },
    { url: absoluteUrl("/contact"), changeFrequency: "yearly", priority: 0.6 },
    { url: absoluteUrl("/services"), changeFrequency: "monthly", priority: 0.8 },
    ...SERVICES.map((s) => ({ url: absoluteUrl(`/services/${s.slug}`), changeFrequency: "monthly" as const, priority: 0.7 })),
    ...categories.map((c) => ({ url: absoluteUrl(`/shop/category/${c.slug}`), lastModified: c.updatedAt, changeFrequency: "weekly" as const, priority: 0.7 })),
    ...products.map((p) => ({ url: absoluteUrl(`/shop/product/${p.slug}`), lastModified: p.updatedAt, changeFrequency: "weekly" as const, priority: 0.8 })),
  ];
}
