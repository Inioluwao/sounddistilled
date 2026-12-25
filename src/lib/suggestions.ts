import "server-only";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { getCategoryList, type FlatCategory } from "./categories";
import { db } from "./db";
import { cardSelect, PUBLISHED } from "./storefront";

/**
 * "Works well with" on product pages (Nix 2026-12-25, approved idea 4).
 *
 * Four slots. Slots 1-2 come from shopping history, slots 3-4 from categories; when one side has
 * nothing, the other fills its slots (Nix 04:00: "first 2 out of 4 suggestions can be method 1 and 2
 * then 3rd and 4th suggested product is method 3").
 *   1. This visitor's own history: what they looked at, put in their cart or bought, newest and
 *      strongest first (bought > cart > viewed).
 *   2. Everyone's history: products that other shoppers who looked at / bought this product also
 *      looked at or bought ("people also..."). Then the most popular products of the same top category.
 *   3. Categories (lowest priority): random picks from this product's subcategories, its sibling
 *      categories under the same parent, and hidden "goes with" rules below (e.g. percussion with
 *      strings, guitar amps with strings). The client doesn't see or edit these (Nix 03:52); they
 *      match category names by keyword, so new categories with similar names pair up by themselves.
 * Sold-out and draft products are never suggested.
 *
 * Privacy: the visitor is a random id in a cookie (sd_vid). No name, email or address goes in
 * ProductEvent. Mentioned in the privacy policy draft.
 */

export const VISITOR_COOKIE = "sd_vid";
const WEIGHT: Record<string, number> = { ORDER: 5, CART: 3, VIEW: 1 };
const DAY = 86_400_000;

/**
 * Hidden "goes with" rules, by keywords in category names (lower case, matched anywhere in a
 * category's full path). Left side: the product's categories; right side: categories to suggest from.
 * Edit here (see docs/DEVELOPER.md). One-way rules: add the reverse if it should go both ways.
 */
export const CATEGORY_PAIRS: [string[], string[]][] = [
  [["percussion", "drum", "bata", "gongon", "iyaalu", "konga", "omele"], ["percussion", "strings", "drums", "stand", "stick"]],
  [["strings"], ["percussion", "guitar", "combo amplifier", "cable", "pedal"]],
  [["guitar"], ["strings", "cable", "pedal", "stand", "combo amplifier"]],
  [["keyboard", "piano", "synth"], ["keyboard", "stand", "pedal", "cable"]],
  [["microphone", "wired", "wireless", "condenser", "dynamic"], ["processors and mixers", "mixer", "cable", "stand", "speaker"]],
  [["processors and mixers", "mixer", "analogue", "digital"], ["microphone", "amplifier", "active", "cable"]],
  [["amplifier", "class "], ["passive", "speaker", "crossover", "processors and mixers", "cable"]],
  [["passive"], ["amplifier", "crossover", "processors and mixers"]],
  [["active", "live sound", "club", "touring", "wedges", "portable"], ["processors and mixers", "microphone", "stand", "cable"]],
  [["raw driver", "tweeter", "crossover", "enclosure"], ["crossover", "eco enclosure", "tweeter", "raw driver", "amplifier"]],
  [["conference"], ["microphone", "ceiling", "wall", "processors and mixers"]],
  [["ceiling", "wall", "installation", "covert"], ["amplifier", "processors and mixers", "conference"]],
  [["vehicle"], ["vehicle"]],
  [["studio"], ["microphone", "processors and mixers", "studio"]],
  [["tv"], ["amplifier", "wall"]],
];

/** This shopper's random visitor id, if they have one yet. */
export async function visitorId(): Promise<string | null> {
  const v = (await cookies()).get(VISITOR_COOKIE)?.value;
  return v && /^[A-Za-z0-9_-]{16,40}$/.test(v) ? v : null;
}

/** Visitor id, made and saved in a cookie if missing. Only from server actions and route handlers. */
export async function ensureVisitorId(): Promise<string> {
  const have = await visitorId();
  if (have) return have;
  const id = randomBytes(16).toString("base64url");
  (await cookies()).set(VISITOR_COOKIE, id, { path: "/", sameSite: "lax", httpOnly: true, maxAge: 60 * 60 * 24 * 365 });
  return id;
}

/** Record what a shopper did. Never throws: suggestions are a nice-to-have. */
export async function logEvents(visitor: string | null, kind: "VIEW" | "CART" | "ORDER", productIds: (string | null | undefined)[]) {
  try {
    const ids = [...new Set(productIds.filter((id): id is string => Boolean(id)))];
    if (!visitor || !ids.length) return;
    if (kind === "VIEW") {
      // One view per product per visitor per half hour is enough.
      const recent = await db.productEvent.findFirst({ where: { visitorId: visitor, productId: ids[0], kind: "VIEW", at: { gt: new Date(Date.now() - 30 * 60_000) } }, select: { id: true } });
      if (recent) return;
    }
    await db.productEvent.createMany({ data: ids.map((productId) => ({ visitorId: visitor, productId, kind })) });
    // Now and then, clear history older than 180 days.
    if (Math.random() < 0.02) await db.productEvent.deleteMany({ where: { at: { lt: new Date(Date.now() - 180 * DAY) } } });
  } catch (e) {
    console.error("Event not saved:", e);
  }
}

const shuffle = <T,>(a: T[]) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/** Categories to pick from for method 3: subcategories, siblings, and the hidden pairs. */
export function relatedCategoryIds(productCategoryIds: string[], all: FlatCategory[]): string[] {
  const own = all.filter((c) => productCategoryIds.includes(c.id));
  const byParent = (pid: string | null) => all.filter((c) => c.parentId === pid);
  const descendants = (id: string): string[] => byParent(id).flatMap((c) => [c.id, ...descendants(c.id)]);
  const out = new Set<string>();
  for (const c of own) {
    for (const d of descendants(c.id)) out.add(d);
    if (c.parentId) for (const s of byParent(c.parentId)) out.add(s.id);
  }
  const hay = own.map((c) => c.path.toLowerCase()).join(" | ");
  for (const [from, to] of CATEGORY_PAIRS) {
    if (!from.some((k) => hay.includes(k))) continue;
    for (const c of all) if (to.some((k) => c.name.toLowerCase().includes(k))) for (const id of [c.id, ...descendants(c.id)]) out.add(id);
  }
  for (const id of productCategoryIds) out.delete(id);
  return [...out];
}

type Scored = Map<string, number>;
const add = (m: Scored, id: string, n: number) => m.set(id, (m.get(id) ?? 0) + n);
const top = (m: Scored) => [...m.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);

/** Up to 4 products to show under "Works well with" on a product page. */
export async function worksWellWith(product: { id: string; categoryIds: string[] }, regionId: string | null, slots = 4) {
  const visitor = await visitorId();
  const since = new Date(Date.now() - 120 * DAY);
  const available = { ...PUBLISHED, stock: { gt: 0 }, NOT: { id: product.id } };

  // Method 1: this visitor's own history.
  const own: Scored = new Map();
  if (visitor) {
    const events = await db.productEvent.findMany({ where: { visitorId: visitor, at: { gt: since }, NOT: { productId: product.id } }, orderBy: { at: "desc" }, take: 200, select: { productId: true, kind: true, at: true } });
    for (const e of events) add(own, e.productId, (WEIGHT[e.kind] ?? 1) / (1 + (Date.now() - e.at.getTime()) / (7 * DAY)));
  }

  // Method 2: everyone's history ("shoppers who looked at this also looked at...").
  const site: Scored = new Map();
  const others = await db.productEvent.findMany({ where: { productId: product.id, at: { gt: since }, ...(visitor ? { NOT: { visitorId: visitor } } : {}) }, distinct: ["visitorId"], take: 300, select: { visitorId: true } });
  if (others.length) {
    const co = await db.productEvent.findMany({ where: { visitorId: { in: others.map((o) => o.visitorId) }, at: { gt: since }, NOT: { productId: product.id } }, take: 3000, select: { productId: true, kind: true } });
    for (const e of co) add(site, e.productId, WEIGHT[e.kind] ?? 1);
  }

  const all = await getCategoryList();
  // Method 2b: popular in the same top category (when no one has looked at this product yet).
  const roots = new Set(
    all.filter((c) => product.categoryIds.includes(c.id)).map((c) => {
      let r = c;
      while (r.parentId) r = all.find((x) => x.id === r.parentId) ?? r;
      return r.id;
    }),
  );
  const inRoot = (id: string): string[] => [id, ...all.filter((c) => c.parentId === id).flatMap((c) => inRoot(c.id))];
  const rootCats = [...roots].flatMap(inRoot);
  if (site.size < slots && rootCats.length) {
    const popular = await db.productEvent.groupBy({
      by: ["productId"],
      where: { at: { gt: since }, NOT: { productId: product.id }, product: { categories: { some: { categoryId: { in: rootCats } } } } },
      _count: { _all: true },
      orderBy: { _count: { productId: "desc" } },
      take: 20,
    });
    for (const p of popular) if (!site.has(p.productId)) site.set(p.productId, p._count._all / 1000);
  }

  // Method 3: related categories, random picks.
  const catIds = relatedCategoryIds(product.categoryIds, all);
  const byCategory = catIds.length
    ? shuffle((await db.product.findMany({ where: { ...available, categories: { some: { categoryId: { in: catIds } } } }, select: { id: true }, take: 60 })).map((p) => p.id))
    : [];

  // Only products that can be bought now.
  const candidateIds = [...new Set([...own.keys(), ...site.keys(), ...byCategory])];
  if (!candidateIds.length) return [];
  const okIds = new Set((await db.product.findMany({ where: { ...available, id: { in: candidateIds } }, select: { id: true } })).map((p) => p.id));
  const history = [top(own), top(site)].map((l) => l.filter((id) => okIds.has(id)));
  const cats = byCategory.filter((id) => okIds.has(id));

  const chosen: string[] = [];
  const take = (list: string[]) => {
    const id = list.find((x) => !chosen.includes(x));
    if (id) chosen.push(id);
    return Boolean(id);
  };
  const half = Math.ceil(slots / 2);
  // Slots 1-2: own history first, then everyone's (each slot falls back to the other list).
  for (let i = 0; i < half; i++) take(i === 0 ? history[0] : history[1]) || take(history[0]) || take(history[1]);
  const historyCount = chosen.length;
  // Slots 3-4: categories.
  while (chosen.length < historyCount + (slots - half) && take(cats));
  // Anything still empty: whatever is left, history first, then categories.
  while (chosen.length < slots && (take(history[0]) || take(history[1]) || take(cats)));

  if (!chosen.length) return [];
  const rows = await db.product.findMany({ where: { id: { in: chosen } }, select: cardSelect(regionId) });
  return chosen.map((id) => rows.find((r) => r.id === id)!).filter(Boolean);
}
