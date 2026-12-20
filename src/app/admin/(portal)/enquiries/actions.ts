"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export async function setEnquiryStatus(id: string, status: string) {
  await requireAdmin();
  if (!["NEW", "REPLIED", "CLOSED"].includes(status)) redirect("/admin/enquiries?error=bad-status");
  await db.enquiry.update({ where: { id }, data: { status } }).catch(() => null);
  revalidatePath("/admin/enquiries");
  redirect("/admin/enquiries?msg=saved");
}

export async function deleteEnquiry(id: string) {
  await requireAdmin();
  await db.enquiry.delete({ where: { id } }).catch(() => null);
  revalidatePath("/admin/enquiries");
  redirect("/admin/enquiries?msg=deleted");
}
