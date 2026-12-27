/**
 * Portal addresses staff may open. Nix 2026-12-23: staff do product work; 2026-12-26 11:40 Lagos: "Yes staff can edit
 * products and add sales manually". Under /admin/orders staff only see the sales they entered (the pages check that),
 * and changing an order stays with admins.
 */
export const STAFF_PATHS = ["/admin/products", "/admin/categories", "/admin/brands", "/admin/series", "/admin/orders", "/admin/help", "/admin/account"];
export function staffMayOpen(pathname: string) {
  return STAFF_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}
