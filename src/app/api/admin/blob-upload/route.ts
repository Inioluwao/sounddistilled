import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { ALLOWED_IMAGE_TYPES, DIRECT_UPLOAD_PATH, MAX_IMAGE_BYTES } from "@/lib/images";

/**
 * Gives a signed-in admin's browser a short-lived token to upload one product
 * photo straight to Vercel Blob. Photos skip the app server, so Vercel's 4.5 MB
 * request limit doesn't apply. The photo is linked to the product afterwards by
 * the attachUploadedImages server action.
 */
export async function POST(request: Request) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json({ error: "Photo storage isn't set up." }, { status: 503 });
  }
  if (!(await getCurrentAdmin())) {
    return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  }

  const body = (await request.json()) as HandleUploadBody;
  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        const match = DIRECT_UPLOAD_PATH.exec(pathname);
        if (!match) throw new Error("Invalid photo name.");
        const product = await db.product.findUnique({ where: { id: match[1] }, select: { id: true } });
        if (!product) throw new Error("Product not found.");
        return {
          allowedContentTypes: ALLOWED_IMAGE_TYPES,
          maximumSizeInBytes: MAX_IMAGE_BYTES,
          addRandomSuffix: false,
          allowOverwrite: false,
        };
      },
    });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}
