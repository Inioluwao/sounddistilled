import { db } from "./db";

export type FlatCategory = {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  sortOrder: number;
  depth: number;
  /** "Speakers › Active › Touring" */
  path: string;
  productCount: number;
  childCount: number;
};

/** All categories in tree order (parents before children), with depth and full path. */
export async function getCategoryList(): Promise<FlatCategory[]> {
  const rows = await db.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { products: true, children: true } } },
  });
  const byParent = new Map<string | null, typeof rows>();
  for (const row of rows) {
    const list = byParent.get(row.parentId) ?? [];
    list.push(row);
    byParent.set(row.parentId, list);
  }
  const out: FlatCategory[] = [];
  const walk = (parentId: string | null, depth: number, prefix: string) => {
    for (const row of byParent.get(parentId) ?? []) {
      const path = prefix ? `${prefix} › ${row.name}` : row.name;
      out.push({
        id: row.id,
        name: row.name,
        slug: row.slug,
        parentId: row.parentId,
        sortOrder: row.sortOrder,
        depth,
        path,
        productCount: row._count.products,
        childCount: row._count.children,
      });
      walk(row.id, depth + 1, path);
    }
  };
  walk(null, 0, "");
  return out;
}

/** Ids of a category and everything below it. */
export function descendantIds(list: FlatCategory[], rootId: string): Set<string> {
  const ids = new Set([rootId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const c of list) {
      if (c.parentId && ids.has(c.parentId) && !ids.has(c.id)) {
        ids.add(c.id);
        grew = true;
      }
    }
  }
  return ids;
}
