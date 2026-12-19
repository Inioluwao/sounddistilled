import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { StorageDriver, StoredFile } from "./types";

export function uploadRoot(): string {
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.UPLOAD_DIR || "./storage/uploads");
}

/** Resolve a storage key to a path inside the upload folder, refusing anything that escapes it. */
export function resolveKey(key: string): string {
  const root = uploadRoot();
  const full = path.resolve(/*turbopackIgnore: true*/ root, key);
  if (full !== root && !full.startsWith(root + path.sep)) {
    throw new Error("Invalid storage key");
  }
  return full;
}

/**
 * Stores files on the server's disk. They are served by the /uploads route,
 * not from /public, because Next.js only serves /public files that existed at build time.
 */
export class LocalStorage implements StorageDriver {
  async save(key: string, data: Buffer): Promise<StoredFile> {
    const full = resolveKey(key);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, data);
    return { key, url: this.urlFor(key) };
  }

  async delete(key: string): Promise<void> {
    await rm(resolveKey(key), { force: true });
  }

  urlFor(key: string): string {
    return `/uploads/${key.split("/").map(encodeURIComponent).join("/")}`;
  }
}
