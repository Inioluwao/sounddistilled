import { NextResponse, type NextRequest } from "next/server";
import { db } from "./lib/db";
import { SESSION_COOKIE, verifySession } from "./lib/session";
import { newHomeIsOn, siteIsOff } from "./lib/site-switch";
import { staffMayOpen } from "./lib/auth-paths";

const OWNER_EMAIL = () => process.env.ADMIN_EMAIL?.trim().toLowerCase() || "";

/** What visitors see while the owner has turned the site off. */
function notFound() {
  return new NextResponse(
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>404 Not found</title></head><body style="font-family:system-ui,sans-serif;padding:2rem"><h1>404</h1><p>This page could not be found.</p></body></html>',
    { status: 404, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } },
  );
}

async function signedInUser(request: NextRequest) {
  const adminId = await verifySession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!adminId) return null;
  return db.adminUser.findUnique({ where: { id: adminId }, select: { id: true, email: true, role: true } });
}

// Pages and server actions also check the session and role themselves; this is the first gate.
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isAdmin = pathname === "/admin" || pathname.startsWith("/admin/");
  const isAdminApi = pathname.startsWith("/api/admin/");

  if (!isAdmin && !isAdminApi) {
    // Payment providers' webhooks keep working so money already paid is still recorded.
    if (pathname.startsWith("/api/payments/") && pathname.endsWith("-webhook")) return NextResponse.next();
    if (await siteIsOff()) return notFound();
    // The front page is the new store home page unless the owner went back to the old site (Launch checklist). The old
    // site's two page addresses then lead to the new pages; not a permanent redirect, so going back still works.
    const oldPage = pathname === "/index.html" || pathname === "/Contact.html";
    if ((pathname === "/" || oldPage) && (await newHomeIsOn())) {
      const url = request.nextUrl.clone();
      if (oldPage) {
        url.pathname = pathname === "/index.html" ? "/" : "/contact";
        return NextResponse.redirect(url);
      }
      url.pathname = "/home";
      return NextResponse.rewrite(url);
    }
    return NextResponse.next();
  }

  if (pathname === "/admin/login") return NextResponse.next();
  const user = await signedInUser(request);
  if (!user) {
    if (isAdminApi) return NextResponse.next(); // the route answers 401 itself
    const url = request.nextUrl.clone();
    url.pathname = "/admin/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  const isOwner = OWNER_EMAIL() ? user.email === OWNER_EMAIL() : false;
  if (!isOwner && (await siteIsOff())) return notFound();
  // Staff accounts only reach product work (Nix 2026-12-23).
  if (!isOwner && user.role === "STAFF" && isAdmin && !staffMayOpen(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/products";
    url.search = pathname === "/admin" ? "" : "?error=staff-only-products";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  // Everything except Next's own files and the logo/favicon the admin login needs.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|logo.jpeg|logo-small.jpeg).*)"],
};
