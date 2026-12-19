import { slugify } from "./slug";

/**
 * Make a slug from `text` that `exists` says is free, adding -2, -3, ... when needed.
 * `exists` should ignore the record being edited.
 */
export async function uniqueSlug(text: string, exists: (slug: string) => Promise<boolean>): Promise<string> {
  const base = slugify(text) || "item";
  let candidate = base;
  for (let n = 2; await exists(candidate); n++) candidate = `${base}-${n}`;
  return candidate;
}
