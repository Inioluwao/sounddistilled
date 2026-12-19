import { LocalStorage } from "./local";
import type { StorageDriver } from "./types";

let driver: StorageDriver | null = null;

/** Pick the storage backend. Add new drivers here (e.g. STORAGE_DRIVER="s3"). */
export function getStorage(): StorageDriver {
  if (driver) return driver;
  switch (process.env.STORAGE_DRIVER ?? "local") {
    case "local":
      driver = new LocalStorage();
      break;
    default:
      throw new Error(`Unknown STORAGE_DRIVER "${process.env.STORAGE_DRIVER}"`);
  }
  return driver;
}

export type { StorageDriver, StoredFile } from "./types";
