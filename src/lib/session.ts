import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "sd_admin_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

function secretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "SESSION_SECRET is missing or too short. Set a random string of at least 32 characters in .env.",
    );
  }
  return new TextEncoder().encode(secret);
}

export async function signSession(adminId: string): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(adminId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(secretKey());
}

/** Returns the admin id and issue time (seconds) inside a valid session token, or null. */
export async function readSession(token: string | undefined): Promise<{ adminId: string; issuedAt: number } | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    if (typeof payload.sub !== "string") return null;
    return { adminId: payload.sub, issuedAt: typeof payload.iat === "number" ? payload.iat : 0 };
  } catch {
    return null;
  }
}

/** Returns the admin id inside a valid session token, or null. */
export async function verifySession(token: string | undefined): Promise<string | null> {
  return (await readSession(token))?.adminId ?? null;
}
