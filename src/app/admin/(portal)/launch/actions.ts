"use server";

import { redirect } from "next/navigation";
import { logActivity } from "@/lib/activity";
import { requireAdmin } from "@/lib/auth";
import { setNewHome } from "@/lib/site-switch";

/** Owner only: make the new store home page the front page, or go back to the old site. */
export async function setFrontPage(formData: FormData) {
  const me = await requireAdmin();
  if (!me.isOwner) redirect("/admin?error=owner-only");
  const on = formData.get("on") === "yes";
  await setNewHome(on);
  await logActivity(me, on ? "Made the new store home page the front page" : "Put the old site back as the front page", "/admin/launch");
  redirect(`/admin/launch?msg=${on ? "home-new" : "home-old"}`);
}
