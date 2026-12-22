import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS, readSession, signSession } from "./session";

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
    },
  });
  // A password change signs out every session made before it.
  if (!admin || session.issuedAt < Math.floor(admin.passwordChangedAt.getTime() / 1000)) return null;
  const isOwner = (await ownerId()) === admin.id;
  // Disabling an account ends its sessions at once (the owner can't be disabled).
  if (admin.disabled && !isOwner) return null;
  return {
    id: admin.id,
    email: admin.email,
    name: admin.name,
    isOwner,
    canAddUsers: isOwner || admin.canAddUsers,
    canChangePasswords: isOwner || admin.canChangePasswords,
    canRemoveUsers: isOwner || admin.canRemoveUsers,
  };
}

export type CurrentAdmin = NonNullable<Awaited<ReturnType<typeof getCurrentAdmin>>>;

/** Use at the top of every admin page and server action. */
export async function requireAdmin() {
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
