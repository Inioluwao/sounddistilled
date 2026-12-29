"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { logActivity } from "@/lib/activity";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { BANK_DETAIL_KEYS, canEditBankDetails } from "@/lib/bank-details";
import { CURRENCIES, getSettings, SETTING_DEFAULTS, type SettingKey } from "@/lib/settings";

const httpsOnly = (value: string) => {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
};

export async function saveSettings(formData: FormData) {
  const me = await requireAdmin();
  const values: Partial<Record<SettingKey, string>> = {};
  // Bank details: only one account may change them (src/lib/bank-details.ts). Anyone else's save leaves them as they are,
  // and a save that tries to change them is refused whole. A form without the fields never blanks them.
  const isBankKey = (key: SettingKey) => (BANK_DETAIL_KEYS as readonly string[]).includes(key);
  const current = await getSettings();
  let bankChanged = false;
  for (const key of Object.keys(SETTING_DEFAULTS) as SettingKey[]) {
    let value = String(formData.get(key) ?? "").trim().slice(0, 120) || SETTING_DEFAULTS[key];
    if (isBankKey(key)) {
      if (!formData.has(key) || value === current[key]) continue;
      if (!canEditBankDetails(me)) redirect("/admin/settings?error=bank-locked#bank");
      bankChanged = true;
    }
    if (key === "currency" && !CURRENCIES.some((c) => c.code === value)) value = "NGN";
    if (key === "reviewsEnabled" || key === "discountsEnabled") value = String(formData.get(key) ?? "") === "yes" ? "yes" : "no";
    if (key === "lowStockDefault") {
      const n = Number.parseInt(String(formData.get(key) ?? ""), 10);
      value = Number.isInteger(n) && n >= 0 && n <= 10000 ? String(n) : SETTING_DEFAULTS.lowStockDefault;
    }
    // Social pages: only full https:// web addresses, so the footer never links anywhere odd.
    if (key.endsWith("Url") && value && !httpsOnly(value)) redirect("/admin/settings?error=bad-url#social");
    values[key] = value;
  }
  for (const [key, value] of Object.entries(values)) {
    await db.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
  }
  revalidatePath("/", "layout");
  await logActivity(me, bankChanged ? "Changed the bank transfer details" : "Changed shop settings", "/admin/settings");
  redirect("/admin/settings?msg=saved");
}
