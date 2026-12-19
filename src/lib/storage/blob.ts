import { del, put } from "@vercel/blob";
import type { StorageDriver, StoredFile } from "./types";

/** Public host suffix of Vercel Blob URLs. */
export const BLOB_HOST_SUFFIX = ".public.blob.vercel-storage.com";

/**
 * Stores files in Vercel Blob (a public store). The blob URL is used as the
 * storage key, because Vercel Blob deletes by URL.
 */
export class VercelBlobStorage implements StorageDriver {
  async save(key: string, data: Buffer, contentType: string): Promise<StoredFile> {
    const blob = await put(key, data, { access: "public", contentType, addRandomSuffix: false });
    return { key: blob.url, url: blob.url };
  }

  async delete(key: string): Promise<void> {
    await del(key);
  }

  urlFor(key: string): string {
    return key;
  }
}

/** True for a URL of a blob in this kind of store, at the given pathname. */
export function isBlobUrlFor(url: string, pathname: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      parsed.hostname.endsWith(BLOB_HOST_SUFFIX) &&
      decodeURIComponent(parsed.pathname) === `/${pathname}`
    );
  } catch {
    return false;
  }
}
