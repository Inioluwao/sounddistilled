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
    // Customer sign-ins are signed with the same secret but carry an audience; never accept them here.
    if (typeof payload.sub !== "string" || payload.aud !== undefined) return null;
    return { adminId: payload.sub, issuedAt: typeof payload.iat === "number" ? payload.iat : 0 };
  } catch {
    return null;
  }
}

/** Returns the admin id inside a valid session token, or null. */
export async function verifySession(token: string | undefined): Promise<string | null> {
  return (await readSession(token))?.adminId ?? null;
}

// ---------------------------------------------------------------------------
// Shopper accounts use their own cookie and an audience, so they can never pass as an admin.
export const CUSTOMER_COOKIE = "sd_customer";
export const CUSTOMER_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days
const CUSTOMER_AUDIENCE = "customer";

export async function signCustomerSession(customerId: string): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(customerId)
    .setAudience(CUSTOMER_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${CUSTOMER_MAX_AGE_SECONDS}s`)
    .sign(secretKey());
}

export async function readCustomerSession(token: string | undefined): Promise<{ customerId: string; issuedAt: number } | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"], audience: CUSTOMER_AUDIENCE });
    if (typeof payload.sub !== "string") return null;
    return { customerId: payload.sub, issuedAt: typeof payload.iat === "number" ? payload.iat : 0 };
  } catch {
    return null;
  }
}
