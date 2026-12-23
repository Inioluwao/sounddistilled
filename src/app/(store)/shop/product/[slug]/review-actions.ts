"use server";

import { db } from "@/lib/db";
import { tooMany, visitorIp } from "@/lib/rate-limit";
import { getSettings } from "@/lib/settings";

export type ReviewState = { error?: string; sent?: boolean; values?: Record<string, string> };

/** A shopper's review. Saved as pending; the shop approves it in Admin › Reviews before it shows. */
export async function submitReview(_prev: ReviewState, formData: FormData): Promise<ReviewState> {
  const productId = String(formData.get("productId") ?? "");
  const v = Object.fromEntries(["name", "rating", "body", "website"].map((k) => [k, String(formData.get(k) ?? "").trim()]));
  const fail = (error: string): ReviewState => ({ error, values: v });
  if (v.website) return { sent: true }; // hidden field only bots fill in
  if ((await getSettings()).reviewsEnabled !== "yes") return fail("Reviews are turned off.");
  const rating = Number(v.rating);
  if (!v.name) return fail("Please enter your name.");
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return fail("Please choose from 1 to 5 stars.");
  if (v.body.length < 10) return fail("Please write a few words about the product (at least 10 characters).");
  const product = await db.product.findFirst({ where: { id: productId, status: "PUBLISHED" }, select: { id: true } });
  if (!product) return fail("This product is no longer available.");
  if (await tooMany(`review:${await visitorIp()}`, 5, 24 * 3_600_000)) return fail("You've sent several reviews today. Please try again tomorrow.");
  await db.review.create({ data: { productId, name: v.name.slice(0, 80), rating, body: v.body.slice(0, 2000) } });
  return { sent: true };
}
