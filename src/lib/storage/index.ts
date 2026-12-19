import { VercelBlobStorage } from "./blob";
import { LocalStorage } from "./local";
import type { StorageDriver } from "./types";

let driver: StorageDriver | null = null;

/**
 * Vercel Blob is used when a Blob store is connected. Older stores add
 * BLOB_READ_WRITE_TOKEN; newer ones add BLOB_STORE_ID and sign in with Vercel's
 * built-in OIDC token instead. Both work.
 */
export function usesVercelBlob(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
}

/**
 * How the browser sends photos:
 * - "token": straight to Blob with a client token (needs BLOB_READ_WRITE_TOKEN)
 * - "presigned": straight to Blob with a presigned URL (BLOB_STORE_ID + OIDC)
 * - "server": posted to this app, saved on local disk (development)
 */
export type UploadMode = "token" | "presigned" | "server";

export function uploadMode(): UploadMode {
  if (process.env.BLOB_READ_WRITE_TOKEN) return "token";
  if (process.env.BLOB_STORE_ID) return "presigned";
  return "server";
}

/** Pick the storage backend: Vercel Blob when configured, otherwise the local disk. */
export function getStorage(): StorageDriver {
  if (driver) return driver;
  const name = process.env.STORAGE_DRIVER ?? (usesVercelBlob() ? "vercel-blob" : "local");
  switch (name) {
    case "vercel-blob":
      driver = new VercelBlobStorage();
      break;
    case "local":
      driver = new LocalStorage();
      break;
    default:
      throw new Error(`Unknown STORAGE_DRIVER "${name}"`);
  }
  return driver;
}

export type { StorageDriver, StoredFile } from "./types";
