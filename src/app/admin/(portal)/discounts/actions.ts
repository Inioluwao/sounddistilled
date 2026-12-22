"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { logActivity } from "@/lib/activity";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { normCode } from "@/lib/discounts";
import { parseAmount } from "@/lib/money";

const back = (q: string): never => redirect(`/admin/discounts?${q}`);

/** "2026-12-31" from a date box -> start or end of that day in Lagos time. */
function lagosDay(value: FormDataEntryValue | null, end: boolean): Date | null | "bad" {
  const v = String(value ?? "").trim();
  if (!v) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return "bad";
  const d = new Date(`${v}T${end ? "23:59:59" : "00:00:00"}+01:00`);
  return Number.isNaN(d.getTime()) ? "bad" : d;
}

export async function createDiscount(formData: FormData) {
  const me = await requireAdmin();
  const code = normCode(String(formData.get("code") ?? ""));
  const kind = formData.get("kind") === "FIXED" ? "FIXED" : "PERCENT";
  if (!/^[A-Z0-9_-]{3,40}$/.test(code)) back("error=code-format");
  if (await db.discountCode.findUnique({ where: { code } })) back("error=code-taken");
  let value: number;
  if (kind === "PERCENT") {
    value = Number(String(formData.get("value") ?? "").trim());
    if (!Number.isInteger(value) || value < 1 || value > 100) back("error=bad-percent");
  } else {
    const v = parseAmount(formData.get("value"));
    if (v === null || Number.isNaN(v) || v <= 0) back("error=bad-price");
    value = v!;
  }
  const minSubtotal = parseAmount(formData.get("minSubtotal"));
  if (Number.isNaN(minSubtotal)) back("error=bad-price");
  const maxText = String(formData.get("maxUses") ?? "").trim();
  const maxUses = maxText === "" ? null : Number(maxText);
  if (maxUses !== null && (!Number.isInteger(maxUses) || maxUses < 1)) back("error=bad-max-uses");
  const startsAt = lagosDay(formData.get("startsAt"), false);
  const endsAt = lagosDay(formData.get("endsAt"), true);
  if (startsAt === "bad" || endsAt === "bad") back("error=bad-date");
  await db.discountCode.create({
    data: { code, kind, value: value!, minSubtotal: minSubtotal || null, maxUses, startsAt: startsAt as Date | null, endsAt: endsAt as Date | null },
  });
  await logActivity(me, `Added discount code ${code}`, "/admin/discounts");
  revalidatePath("/admin/discounts");
  back("msg=created");
}

export async function toggleDiscount(id: string) {
  const me = await requireAdmin();
  const d = await db.discountCode.findUnique({ where: { id } });
  if (!d) back("error=not-found");
  await db.discountCode.update({ where: { id }, data: { active: !d!.active } });
  await logActivity(me, `Turned discount code ${d!.code} ${d!.active ? "off" : "on"}`, "/admin/discounts");
  revalidatePath("/admin/discounts");
  back("msg=saved");
}

export async function deleteDiscount(id: string) {
  const me = await requireAdmin();
  const gone = await db.discountCode.delete({ where: { id } }).catch(() => null);
  if (gone) await logActivity(me, `Deleted discount code ${gone.code}`, "/admin/discounts");
  revalidatePath("/admin/discounts");
  back("msg=deleted");
}
