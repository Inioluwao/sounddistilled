"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { logActivity } from "@/lib/activity";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { CURRENCIES, SETTING_DEFAULTS, type SettingKey } from "@/lib/settings";

export async function saveSettings(formData: FormData) {
  const me = await requireAdmin();
  for (const key of Object.keys(SETTING_DEFAULTS) as SettingKey[]) {
    let value = String(formData.get(key) ?? "").trim().slice(0, 120) || SETTING_DEFAULTS[key];
    if (key === "currency" && !CURRENCIES.some((c) => c.code === value)) value = "NGN";
    if (key === "reviewsEnabled") value = value === "yes" ? "yes" : "no";
    await db.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
  }
  revalidatePath("/", "layout");
  await logActivity(me, "Changed shop settings", "/admin/settings");
  redirect("/admin/settings?msg=saved");
}
