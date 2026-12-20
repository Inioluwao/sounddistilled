"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { REGION_COOKIE } from "@/lib/storefront";

/** Remember the shopper's location so prices for that place are shown. */
export async function setRegion(formData: FormData) {
  const code = String(formData.get("region") ?? "");
  const back = String(formData.get("back") ?? "/shop");
  const store = await cookies();
  const region = code ? await db.region.findFirst({ where: { code, active: true } }) : null;
  if (region) store.set(REGION_COOKIE, region.code, { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
  else store.delete(REGION_COOKIE);
  // Only go back to a page on this site.
  redirect(back.startsWith("/") && !back.startsWith("//") ? back : "/shop");
}
