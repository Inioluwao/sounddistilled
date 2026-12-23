"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { logActivity } from "@/lib/activity";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export async function moderateReview(id: string, action: "approve" | "hide" | "delete") {
  const me = await requireAdmin();
  const review = await db.review.findUnique({ where: { id }, include: { product: { select: { name: true, slug: true } } } });
  if (!review) redirect("/admin/reviews?error=not-found");
  if (action === "delete") await db.review.delete({ where: { id } });
  else await db.review.update({ where: { id }, data: { status: action === "approve" ? "APPROVED" : "PENDING" } });
  const verb = action === "approve" ? "Approved" : action === "hide" ? "Hid" : "Deleted";
  await logActivity(me, `${verb} a review of "${review!.product.name}" by ${review!.name}`, "/admin/reviews");
  revalidatePath(`/shop/product/${review!.product.slug}`);
  redirect(`/admin/reviews?msg=review-${action}`);
}
