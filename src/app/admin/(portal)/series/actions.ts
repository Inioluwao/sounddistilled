"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireProductAccess } from "@/lib/auth";
import { db } from "@/lib/db";
import { uniqueSlug } from "@/lib/unique-slug";

const back = (query: string): never => redirect(`/admin/series?${query}`);

async function read(formData: FormData) {
  const brandId = String(formData.get("brandId") ?? "") || null;
  const brand = brandId ? await db.brand.findUnique({ where: { id: brandId } }) : null;
  return {
    name: String(formData.get("name") ?? "").trim().slice(0, 120),
    description: String(formData.get("description") ?? "").trim().slice(0, 2000) || null,
    brandId: brand ? brand.id : null,
    brandName: brand?.name ?? null,
  };
}

async function nameTaken(name: string, brandId: string | null, exceptId?: string) {
  const rows = await db.series.findMany({ where: { brandId, NOT: exceptId ? { id: exceptId } : undefined } });
  return rows.some((r) => r.name.toLowerCase() === name.toLowerCase());
}

export async function createSeries(formData: FormData) {
  await requireProductAccess();
  const { brandName, ...data } = await read(formData);
  if (!data.name) back("error=name-required");
  if (await nameTaken(data.name, data.brandId)) back("error=name-taken");
  const slug = await uniqueSlug(brandName ? `${brandName} ${data.name}` : data.name, async (s) =>
    Boolean(await db.series.findUnique({ where: { slug: s } })),
  );
  await db.series.create({ data: { ...data, slug } });
  revalidatePath("/admin/series");
  back("msg=created");
}

export async function updateSeries(id: string, formData: FormData) {
  await requireProductAccess();
  const { brandName: _brandName, ...data } = await read(formData);
  if (!data.name) back("error=name-required");
  if (await nameTaken(data.name, data.brandId, id)) back("error=name-taken");
  await db.series.update({ where: { id }, data });
  revalidatePath("/admin/series");
  back("msg=saved");
}

export async function deleteSeries(id: string) {
  await requireProductAccess();
  const count = await db.product.count({ where: { seriesId: id } });
  if (count > 0) back("error=has-products");
  await db.series.delete({ where: { id } }).catch(() => null);
  revalidatePath("/admin/series");
  back("msg=deleted");
}
