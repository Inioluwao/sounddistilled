import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { siteIsOff } from "./site-switch";
import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS, readSession, signSession } from "./session";

/**
 * Roles (Nix 2026-12-23): "Staff members: only product related tasks permissions / Admin: everything /
 * My account: everything, including disable site with 404". The owner (ADMIN_EMAIL) sits above both.
 */
export const ROLES = [
  { value: "ADMIN", label: "Admin", hint: "Everything in the portal: orders, products, users, settings and the rest." },
  { value: "STAFF", label: "Staff", hint: "Products, photos, stock, options, categories, brands and series, and entering sales made by phone, WhatsApp or in the shop. They see only the sales they entered." },
] as const;
export type Role = (typeof ROLES)[number]["value"];
export const roleLabel = (role: string) => ROLES.find((r) => r.value === role)?.label ?? "Admin";

export { STAFF_PATHS, staffMayOpen } from "./auth-paths";

export type UserRights = { canAddUsers: boolean; canChangePasswords: boolean; canRemoveUsers: boolean };
export const RIGHTS: { key: keyof UserRights; label: string }[] = [
  { key: "canAddUsers", label: "Add users" },
  { key: "canChangePasswords", label: "Set other users' passwords and names" },
  { key: "canRemoveUsers", label: "Remove users" },
];

/**
 * The owner is the account set in Vercel as ADMIN_EMAIL. It has every right, is hidden from
 * everyone else's Users list, and nobody else can change, disable or remove it. If ADMIN_EMAIL
 * isn't set, the oldest account is the owner, so there is always one.
 */
export async function ownerId(): Promise<string | null> {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (email) {
    const owner = await db.adminUser.findUnique({ where: { email }, select: { id: true } });
    if (owner) return owner.id;
  }
  const oldest = await db.adminUser.findFirst({ orderBy: { createdAt: "asc" }, select: { id: true } });
  return oldest?.id ?? null;
}

export async function getCurrentAdmin() {
  const store = await cookies();
  const session = await readSession(store.get(SESSION_COOKIE)?.value);
  if (!session) return null;
  const admin = await db.adminUser.findUnique({
    where: { id: session.adminId },
    select: {
      id: true,
      email: true,
      name: true,
      passwordChangedAt: true,
      disabled: true,
      canAddUsers: true,
      canChangePasswords: true,
      canRemoveUsers: true,
      role: true,
    },
  });
  // A password change signs out every session made before it.
  if (!admin || session.issuedAt < Math.floor(admin.passwordChangedAt.getTime() / 1000)) return null;
  const isOwner = (await ownerId()) === admin.id;
  // Disabling an account ends its sessions at once (the owner can't be disabled).
  if (admin.disabled && !isOwner) return null;
  // While the owner has turned the site off, only the owner can use the portal.
  if (!isOwner && (await siteIsOff())) return null;
  const isStaff = !isOwner && admin.role === "STAFF";
  // An admin holds every user right; staff hold none.
  const full = isOwner || !isStaff;
  return {
    id: admin.id,
    email: admin.email,
    name: admin.name,
    isOwner,
    isStaff,
    role: (isOwner ? "OWNER" : isStaff ? "STAFF" : "ADMIN") as "OWNER" | Role,
    canAddUsers: full,
    canChangePasswords: full,
    canRemoveUsers: full,
  };
}

export type CurrentAdmin = NonNullable<Awaited<ReturnType<typeof getCurrentAdmin>>>;

/**
 * Use at the top of every admin page and server action that isn't product work.
 * Staff are sent to Products, so anything that forgets to choose stays closed to them.
 */
export async function requireAdmin() {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin/login");
  if (admin.isStaff) redirect("/admin/products?error=staff-only-products");
  return admin;
}

/** Product work (products, photos, stock, options, categories, brands, series) and My account: staff too. */
export async function requireProductAccess() {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}

export async function startSession(adminId: string) {
  const store = await cookies();
  store.set(SESSION_COOKIE, await signSession(adminId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function endSession() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}
