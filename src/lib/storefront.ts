import "server-only";
import { cookies } from "next/headers";
import type { Prisma } from "@prisma/client";
import { db } from "./db";

export const REGION_COOKIE = "sd_region";

/** The shopper's chosen location (from a cookie), or null when they haven't picked one. */
export async function getShopperRegion() {
  const store = await cookies();
  const code = store.get(REGION_COOKIE)?.value;
  if (!code) return null;
  return db.region.findFirst({ where: { code, active: true }, select: { id: true, name: true, code: true, deliveryFee: true } });
}

export function activeRegions() {
  return db.region.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, code: true } });
}

/** Only published products are ever shown in the shop. */
export const PUBLISHED: Prisma.ProductWhereInput = { status: "PUBLISHED" };

/** Fields a product card needs, with the price for one location (if any). */
export function cardSelect(regionId: string | null) {
  return {
    id: true,
    name: true,
    slug: true,
    price: true,
    compareAtPrice: true,
    stock: true,
    source: true,
    productType: true,
    brand: { select: { name: true } },
    series: { select: { name: true } },
    images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true, alt: true } },
    regionPrices: { where: { regionId: regionId ?? "__none__" }, select: { price: true } },
    variants: { select: { price: true } },
  } satisfies Prisma.ProductSelect;
}

export type CardProduct = Prisma.ProductGetPayload<{ select: ReturnType<typeof cardSelect> }>;

/** Price for the shopper's location: the location's own price if set, otherwise the normal price. */
export function priceFor(product: { price: number; regionPrices: { price: number }[] }): number {
  return product.regionPrices[0]?.price ?? product.price;
}

export const SORTS = [
  { value: "new", label: "Newest" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "name", label: "Name A–Z" },
] as const;

export function orderFor(sort: string): Prisma.ProductOrderByWithRelationInput[] {
  switch (sort) {
    case "price-asc":
      return [{ price: "asc" }];
    case "price-desc":
      return [{ price: "desc" }];
    case "name":
      return [{ name: "asc" }];
    default:
      return [{ featured: "desc" }, { createdAt: "desc" }];
  }
}

export const PAGE_SIZE = 24;
