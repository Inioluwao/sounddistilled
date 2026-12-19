import { readFile } from "node:fs/promises";
import path from "node:path";
import { CONTENT_TYPES } from "@/lib/images";
import { resolveKey } from "@/lib/storage/local";

// Serves files saved by the local storage driver.
export async function GET(_request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path: parts } = await params;
  const ext = path.extname(parts.at(-1) ?? "").slice(1).toLowerCase();
  const contentType = CONTENT_TYPES[ext];
  if (!contentType) return new Response("Not found", { status: 404 });
  try {
    const data = await readFile(resolveKey(parts.join("/")));
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
