"use server";

import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity";
import { requireProductAccess } from "@/lib/auth";
import { importProductsCsv, type ImportReport } from "@/lib/product-csv";

export type ImportState = { error?: string; report?: ImportReport; applied?: boolean; fileText?: string; fileName?: string };

// Vercel refuses requests over 4.5 MB, so keep files under 4 MB.
const MAX_BYTES = 4 * 1024 * 1024;

/** Step 1 checks the file and shows what would happen; step 2 ("Import") saves it. */
export async function importProducts(_prev: ImportState, formData: FormData): Promise<ImportState> {
  const me = await requireProductAccess();
  const apply = formData.get("mode") === "apply";
  let text = String(formData.get("fileText") ?? "");
  let fileName = String(formData.get("fileName") ?? "");
  const file = formData.get("file");
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_BYTES) return { error: "That file is larger than 4 MB. Split it into smaller files." };
    text = await file.text();
    fileName = file.name;
  }
  if (!text.trim()) return { error: "Choose a CSV file to import." };
  if (text.length > MAX_BYTES) return { error: "That file is larger than 4 MB. Split it into smaller files." };
  const report = await importProductsCsv(text, apply);
  if (apply) {
    await logActivity(me, `Imported products from ${fileName || "a spreadsheet"}`, "/admin/products");
    revalidatePath("/admin/products");
    revalidatePath("/shop");
    return { report, applied: true, fileName };
  }
  return { report, fileText: text, fileName };
}
