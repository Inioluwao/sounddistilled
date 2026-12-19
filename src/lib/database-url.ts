/**
 * Find the Postgres connection strings, whatever names the hosting set them under.
 *
 * Accepted, in order of preference:
 *   pooled (used by the app):   DATABASE_URL, POSTGRES_PRISMA_URL, POSTGRES_URL,
 *                               or any prefixed <PREFIX>_DATABASE_URL / <PREFIX>_POSTGRES_PRISMA_URL / <PREFIX>_POSTGRES_URL
 *   direct (used by migrations): DATABASE_URL_UNPOOLED, POSTGRES_URL_NON_POOLING,
 *                               or the same names with a prefix; falls back to the pooled one.
 *
 * Neon's Vercel integration sets DATABASE_URL + DATABASE_URL_UNPOOLED (and the POSTGRES_* names),
 * optionally with a prefix such as STORAGE_.
 */
const POOLED = ["DATABASE_URL", "POSTGRES_PRISMA_URL", "POSTGRES_URL"];
const DIRECT = ["DATABASE_URL_UNPOOLED", "POSTGRES_URL_NON_POOLING"];

function find(env: NodeJS.ProcessEnv, names: string[]): { name: string; value: string } | null {
  const isUrl = (v: string | undefined): v is string => Boolean(v && /^postgres(ql)?:\/\//.test(v.trim()));
  for (const name of names) {
    if (isUrl(env[name])) return { name, value: env[name]!.trim() };
  }
  for (const name of names) {
    const key = Object.keys(env)
      .sort()
      .find((k) => k.endsWith(`_${name}`) && isUrl(env[k]));
    if (key) return { name: key, value: env[key]!.trim() };
  }
  return null;
}

export function resolveDatabaseUrls(env: NodeJS.ProcessEnv = process.env) {
  const pooled = find(env, POOLED);
  const direct = find(env, DIRECT) ?? pooled;
  return { pooled, direct };
}
