import { VercelBlobStorage } from "./blob";
import { LocalStorage } from "./local";
import type { StorageDriver } from "./types";

let driver: StorageDriver | null = null;

/** Vercel Blob is used whenever its token is set (on Vercel it is added automatically). */
export function usesVercelBlob(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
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
