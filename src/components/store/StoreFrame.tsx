"use client";

import { usePathname } from "next/navigation";

/**
 * Wraps every shop page. Nix (2026-12-25): pages other than the home page should match the home
 * page's dark style, with a textured background fitting sound equipment, and different textures on
 * different pages so the client can choose. Which texture is where:
 *   shop, categories, brands -> "foam"     (acoustic foam wedges)
 *   product pages            -> "grille"   (speaker grille mesh)
 *   cart                     -> "waves"    (sound wave rings)
 *   checkout and order pages -> "metal"    (brushed metal, like an amp's front panel)
 *   everything else          -> "desk"     (mixing desk channel strips)
 * Once one is chosen, set FORCED to it (e.g. "grille") and every page uses that one.
 */
const FORCED: string | null = null;

export function textureFor(path: string) {
  if (FORCED) return FORCED;
  if (path.startsWith("/shop/product/")) return "grille";
  if (path.startsWith("/shop/cart")) return "waves";
  if (path.startsWith("/shop/checkout") || path.startsWith("/shop/order") || path.startsWith("/shop/track")) return "metal";
  if (path.startsWith("/shop")) return "foam";
  return "desk";
}

export function StoreFrame({ children }: { children: React.ReactNode }) {
  const path = usePathname() ?? "/";
  return <div className={`store store-themed texture-${textureFor(path)}`}>{children}</div>;
}
