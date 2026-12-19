import { issueSignedToken } from "@vercel/blob";
import {
  handleUpload,
  handleUploadPresigned,
  type HandleUploadBody,
  type HandleUploadPresignedBody,
} from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { ALLOWED_IMAGE_TYPES, DIRECT_UPLOAD_PATH, MAX_IMAGE_BYTES } from "@/lib/images";
import { uploadMode } from "@/lib/storage";

/**
 * Lets a signed-in admin's browser upload one product photo straight to Vercel
 * Blob. Photos skip the app server, so Vercel's 4.5 MB request limit doesn't
 * apply. The photo is linked to the product afterwards by attachUploadedImages.
 *
 * Works with both kinds of Blob setup: a read-write token (client token) or a
 * store id with Vercel OIDC (presigned URL).
 */
async function checkPath(pathname: string) {
  const match = DIRECT_UPLOAD_PATH.exec(pathname);
  if (!match) throw new Error("Invalid photo name.");
  const product = await db.product.findUnique({ where: { id: match[1] }, select: { id: true } });
  if (!product) throw new Error("Product not found.");
}

const limits = { allowedContentTypes: ALLOWED_IMAGE_TYPES, maximumSizeInBytes: MAX_IMAGE_BYTES };

export async function POST(request: Request) {
  const mode = uploadMode();
  if (mode === "server") {
    return NextResponse.json({ error: "Photo storage isn't set up." }, { status: 503 });
  }
  if (!(await getCurrentAdmin())) {
    return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  }

  try {
    if (mode === "token") {
      const body = (await request.json()) as HandleUploadBody;
      const result = await handleUpload({
        body,
        request,
        onBeforeGenerateToken: async (pathname) => {
          await checkPath(pathname);
          return { ...limits, addRandomSuffix: false, allowOverwrite: false };
        },
      });
      return NextResponse.json(result);
    }

    const body = (await request.json()) as HandleUploadPresignedBody;
    const result = await handleUploadPresigned({
      body,
      request,
      // Only used to verify upload-finished callbacks, which this app doesn't request.
      webhookPublicKey: process.env.BLOB_WEBHOOK_PUBLIC_KEY || "unused",
      getSignedToken: async (pathname) => {
        await checkPath(pathname);
        const token = await issueSignedToken({
          pathname,
          operations: ["put"],
          validUntil: Date.now() + 10 * 60 * 1000,
          ...limits,
        });
        return { token, urlOptions: { ...limits, addRandomSuffix: false, allowOverwrite: false } };
      },
    });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}
