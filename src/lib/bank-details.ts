import type { CurrentAdmin } from "./auth";
import { db } from "./db";

/**
 * BANK-DETAILS-EDITOR
 * The only account that may change the bank details customers pay into (Nix 2026-12-29: "ensure only the
 * soundistilled emal can edit account details"). To hand this to another email, change it here and redeploy.
 *
 * Checked on the server in admin/(portal)/settings/actions.ts. admin/(portal)/users/actions.ts keeps the account safe:
 * only the store owner can add it, or set its password, role or name, or remove it.
 */
export const BANK_DETAILS_EDITOR_EMAIL = "soundistilledventures@gmail.com";

export const BANK_DETAIL_KEYS = ["bankName", "bankAccountName", "bankAccountNumber"] as const;

export const isBankEditorEmail = (email: string) => email.trim().toLowerCase() === BANK_DETAILS_EDITOR_EMAIL.toLowerCase();

export const canEditBankDetails = (admin: Pick<CurrentAdmin, "email" | "isStaff">) => !admin.isStaff && isBankEditorEmail(admin.email);

/** Why nobody can change the bank details right now, or null when the editor's account can sign in as an admin. */
export async function bankEditorProblem(ownerId: string | null): Promise<"missing" | "disabled" | "staff" | null> {
  const user = await db.adminUser.findFirst({
    where: { email: { equals: BANK_DETAILS_EDITOR_EMAIL, mode: "insensitive" } },
    select: { id: true, disabled: true, role: true },
  });
  if (!user) return "missing";
  if (user.id === ownerId) return null;
  if (user.disabled) return "disabled";
  return user.role === "STAFF" ? "staff" : null;
}
