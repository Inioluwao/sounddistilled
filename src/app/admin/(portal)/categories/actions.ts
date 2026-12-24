"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireProductAccess } from "@/lib/auth";
import { descendantIds, getCategoryList } from "@/lib/categories";
import { db } from "@/lib/db";
import { slugify } from "@/lib/slug";
import { uniqueSlug } from "@/lib/unique-slug";

const back = (query: string): never => redirect(`/admin/categories?${query}`);

export async function createCategory(formData: FormData) {
  await requireProductAccess();
  const name = String(formData.get("name") ?? "").trim().slice(0, 120);
  const parentId = String(formData.get("parentId") ?? "") || null;
  if (!name) back("error=name-required");

  const parent = parentId ? await db.category.findUnique({ where: { id: parentId } }) : null;
  if (parentId && !parent) back("error=not-found");
  const siblings = await db.category.findMany({ where: { parentId } });
  if (siblings.some((s) => s.name.toLowerCase() === name.toLowerCase())) back("error=name-taken");

  const slug = await uniqueSlug(parent ? `${parent.slug}-${slugify(name)}` : name, async (s) =>
    Boolean(await db.category.findUnique({ where: { slug: s } })),
  );
  const created = await db.category.create({
    data: { name, slug, parentId, sortOrder: siblings.length },
  });
  revalidatePath("/admin/categories");
  back(`msg=created#cat-${created.id}`);
}

export async function updateCategory(id: string, formData: FormData) {
  await requireProductAccess();
  const name = String(formData.get("name") ?? "").trim().slice(0, 120);
  const parentId = String(formData.get("parentId") ?? "") || null;
  const description = String(formData.get("description") ?? "").trim().slice(0, 2000) || null;
  const sortOrder = Number.parseInt(String(formData.get("sortOrder") ?? "0"), 10);
  if (!name) back("error=name-required");

  const list = await getCategoryList();
  if (!list.some((c) => c.id === id)) back("error=not-found");
  if (parentId && descendantIds(list, id).has(parentId)) back("error=bad-parent");
  if (list.some((c) => c.id !== id && c.parentId === parentId && c.name.toLowerCase() === name.toLowerCase())) {
    back("error=name-taken");
  }

  await db.category.update({
    where: { id },
    data: { name, parentId, description, sortOrder: Number.isFinite(sortOrder) ? sortOrder : 0 },
  });
  revalidatePath("/admin/categories");
  back(`msg=saved#cat-${id}`);
}

export async function deleteCategory(id: string) {
  await requireProductAccess();
  const category = await db.category.findUnique({
    where: { id },
    include: { _count: { select: { children: true, products: true } } },
  });
  if (!category) back("error=not-found");
  if (category!._count.children > 0) back(`error=has-children#cat-${id}`);
  if (category!._count.products > 0) back(`error=has-products#cat-${id}`);
  await db.category.delete({ where: { id } });
  revalidatePath("/admin/categories");
  back("msg=deleted");
}
