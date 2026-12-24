"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireProductAccess } from "@/lib/auth";
import { db } from "@/lib/db";
import { uniqueSlug } from "@/lib/unique-slug";

const back = (query: string): never => redirect(`/admin/brands?${query}`);

function read(formData: FormData) {
  const website = String(formData.get("website") ?? "").trim().slice(0, 300);
  return {
    name: String(formData.get("name") ?? "").trim().slice(0, 120),
    description: String(formData.get("description") ?? "").trim().slice(0, 2000) || null,
    website: website ? (/^https?:\/\//i.test(website) ? website : `https://${website}`) : null,
  };
}

export async function createBrand(formData: FormData) {
  await requireProductAccess();
  const data = read(formData);
  if (!data.name) back("error=name-required");
  const all = await db.brand.findMany({ select: { name: true } });
  if (all.some((b) => b.name.toLowerCase() === data.name.toLowerCase())) back("error=name-taken");
  const slug = await uniqueSlug(data.name, async (s) => Boolean(await db.brand.findUnique({ where: { slug: s } })));
  await db.brand.create({ data: { ...data, slug } });
  revalidatePath("/admin/brands");
  back("msg=created");
}

export async function updateBrand(id: string, formData: FormData) {
  await requireProductAccess();
  const data = read(formData);
  if (!data.name) back("error=name-required");
  const all = await db.brand.findMany({ where: { NOT: { id } }, select: { name: true } });
  if (all.some((b) => b.name.toLowerCase() === data.name.toLowerCase())) back("error=name-taken");
  await db.brand.update({ where: { id }, data });
  revalidatePath("/admin/brands");
  back("msg=saved");
}

export async function deleteBrand(id: string) {
  await requireProductAccess();
  const count = await db.product.count({ where: { brandId: id } });
  if (count > 0) back("error=has-products");
  await db.brand.delete({ where: { id } }).catch(() => null);
  revalidatePath("/admin/brands");
  back("msg=deleted");
}
