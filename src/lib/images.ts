import { randomUUID } from "node:crypto";

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB per image

const SIGNATURES: { ext: string; type: string; test: (b: Buffer) => boolean }[] = [
  { ext: "jpg", type: "image/jpeg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: "png", type: "image/png", test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { ext: "gif", type: "image/gif", test: (b) => b.subarray(0, 4).toString("ascii") === "GIF8" },
  { ext: "webp", type: "image/webp", test: (b) => b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP" },
  { ext: "avif", type: "image/avif", test: (b) => b.subarray(4, 12).toString("ascii") === "ftypavif" },
];

export type CheckedImage = { data: Buffer; ext: string; type: string; name: string };

/** Read an uploaded File and confirm from its bytes that it really is a supported image. */
export async function checkImage(file: File): Promise<CheckedImage | { error: string }> {
  if (file.size === 0) return { error: `"${file.name}" is empty.` };
  if (file.size > MAX_IMAGE_BYTES) return { error: `"${file.name}" is larger than 10 MB.` };
  const data = Buffer.from(await file.arrayBuffer());
  const match = SIGNATURES.find((s) => s.test(data));
  if (!match) return { error: `"${file.name}" is not a JPG, PNG, WebP, GIF or AVIF image.` };
  return { data, ext: match.ext, type: match.type, name: file.name };
}

export function imageKey(productId: string, ext: string): string {
  return `products/${productId}/${randomUUID()}.${ext}`;
}

/** Files from a multiple file input, ignoring the empty entry browsers send when nothing is picked. */
export function filesFrom(formData: FormData, field: string): File[] {
  return formData
    .getAll(field)
    .filter((v): v is File => typeof v === "object" && v !== null && "arrayBuffer" in v && v.size > 0);
}

export const CONTENT_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
  avif: "image/avif",
};

export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];

/** Pathname for a photo uploaded straight from the browser: products/<id>/<uuid>.<ext> */
export const DIRECT_UPLOAD_PATH = /^products\/([a-z0-9]{20,40})\/[0-9a-f-]{36}\.(jpg|png|webp|gif|avif)$/;
