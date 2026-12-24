"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { logActivity } from "@/lib/activity";
import { requireProductAccess } from "@/lib/auth";
import { setSiteOff } from "@/lib/site-switch";

/** Owner only: turn the whole public site off (404) or back on. */
export async function setSiteSwitch(formData: FormData) {
  const me = await requireProductAccess();
  if (!me.isOwner) redirect("/admin/account?error=owner-only");
  const off = formData.get("off") === "yes";
  if (off && String(formData.get("confirm") ?? "").trim() !== "TURN OFF") redirect("/admin/account?error=confirm-site-off");
  await setSiteOff(off);
  await logActivity(me, off ? "Turned the public site off" : "Turned the public site back on", "/admin/account");
  revalidatePath("/", "layout");
  redirect(`/admin/account?msg=${off ? "site-off" : "site-on"}`);
}
