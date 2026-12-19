"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { SETTING_DEFAULTS, type SettingKey } from "@/lib/settings";

export async function saveSettings(formData: FormData) {
  await requireAdmin();
  for (const key of Object.keys(SETTING_DEFAULTS) as SettingKey[]) {
    const value = String(formData.get(key) ?? "").trim().slice(0, 120) || SETTING_DEFAULTS[key];
    await db.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
  }
  revalidatePath("/admin", "layout");
  redirect("/admin/settings?msg=saved");
}
