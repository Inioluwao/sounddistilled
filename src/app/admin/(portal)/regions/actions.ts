"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseAmount } from "@/lib/money";

const back = (query: string): never => redirect(`/admin/regions?${query}`);
const KINDS = ["STATE", "COUNTRY", "ZONE"];

export async function createRegion(formData: FormData) {
  await requireAdmin();
  const name = String(formData.get("name") ?? "").trim().slice(0, 120);
  const code = String(formData.get("code") ?? "").trim().toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 20);
  const kindInput = String(formData.get("kind") ?? "ZONE");
  if (!name) back("error=name-required");
  if (!code) back("error=code-required");
  if (await db.region.findUnique({ where: { code } })) back("error=code-taken");
  const count = await db.region.count();
  await db.region.create({ data: { name, code, kind: KINDS.includes(kindInput) ? kindInput : "ZONE", sortOrder: count } });
  revalidatePath("/admin/regions");
  back("msg=created");
}

export async function toggleRegion(id: string) {
  await requireAdmin();
  const region = await db.region.findUnique({ where: { id } });
  if (!region) back("error=not-found");
  await db.region.update({ where: { id }, data: { active: !region!.active } });
  revalidatePath("/admin/regions");
  back(`msg=saved#region-${id}`);
}

export async function deleteRegion(id: string) {
  await requireAdmin();
  await db.region.delete({ where: { id } }).catch(() => null);
  revalidatePath("/admin/regions");
  back("msg=deleted");
}

/** Delivery fee for one location. Empty = "to be confirmed" with each customer; 0 = free delivery. */
export async function setDeliveryFee(id: string, formData: FormData) {
  await requireAdmin();
  const fee = parseAmount(formData.get("deliveryFee"));
  if (Number.isNaN(fee) || (fee !== null && fee > 2_000_000_000)) back(`error=bad-price#region-${id}`);
  await db.region.update({ where: { id }, data: { deliveryFee: fee } }).catch(() => null);
  revalidatePath("/admin/regions");
  back(`msg=saved#region-${id}`);
}
