export type StoredFile = {
  /** Key inside the storage backend, saved on ProductImage.storageKey. */
  key: string;
  /** Public URL for showing the file. */
  url: string;
};

/**
 * Where uploaded files live. The local driver writes to disk; an S3,
 * Cloudinary or Supabase driver can implement the same three methods.
 */
export interface StorageDriver {
  save(key: string, data: Buffer, contentType: string): Promise<StoredFile>;
  delete(key: string): Promise<void>;
  urlFor(key: string): string;
}
