"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { logActivity } from "@/lib/activity";
import { requireAdmin } from "@/lib/auth";
import { isPolicySlug, PLACEHOLDER, POLICIES, savePolicyText } from "@/lib/policies";

export async function savePolicy(formData: FormData) {
  const me = await requireAdmin();
  const slug = String(formData.get("slug") ?? "");
  if (!isPolicySlug(slug)) redirect("/admin/policies?error=not-found");
  const text = String(formData.get("text") ?? "");
  if (PLACEHOLDER.test(text)) redirect(`/admin/policies?edit=${slug}&error=policy-placeholders#edit`);
  await savePolicyText(slug, text);
  const title = POLICIES.find((p) => p.slug === slug)!.title;
  await logActivity(me, `${text.trim() ? "Updated" : "Removed"} the "${title}" page`, "/admin/policies");
  revalidatePath("/", "layout");
  redirect(`/admin/policies?msg=${text.trim() ? "policy-saved" : "policy-removed"}`);
}
