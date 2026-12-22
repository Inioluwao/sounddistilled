import "server-only";
import { db } from "./db";

/** Notes what an admin user did, for Admin › Activity. Never stops the action if it fails. */
export async function logActivity(actor: { email: string }, action: string, link?: string) {
  await db.adminLog.create({ data: { actor: actor.email, action: action.slice(0, 300), link: link ?? null } }).catch(() => null);
}
