/** Portal addresses staff may open (Nix 2026-12-23: staff do product work only). */
export const STAFF_PATHS = ["/admin/products", "/admin/categories", "/admin/brands", "/admin/series", "/admin/help", "/admin/account"];
export function staffMayOpen(pathname: string) {
  return STAFF_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}
