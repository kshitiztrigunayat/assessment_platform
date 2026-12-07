/**
 * Database connection string.
 * Supabase (direct connection), from separate parts. The password is encoded for you, so special characters are fine:
 *   SUPABASE_PROJECT_REF  the id in db.<ref>.supabase.co  (or give SUPABASE_DB_HOST instead)
 *   SUPABASE_DB_PASSWORD
 *   SUPABASE_DB_USER (default postgres), SUPABASE_DB_PORT (default 5432), SUPABASE_DB_NAME (default postgres),
 *   SUPABASE_DB_SSLMODE (optional, e.g. require)
 * If neither SUPABASE_DB_HOST nor SUPABASE_PROJECT_REF is set, the single DATABASE_URL is used (local Postgres).
 */
export function databaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  const host = env.SUPABASE_DB_HOST?.trim() || (env.SUPABASE_PROJECT_REF ? `db.${env.SUPABASE_PROJECT_REF.trim()}.supabase.co` : "");
  if (host) {
    if (!env.SUPABASE_DB_PASSWORD) throw new Error("SUPABASE_DB_PASSWORD is not set");
    const u = new URL("postgresql://placeholder");
    u.hostname = host;
    u.port = (env.SUPABASE_DB_PORT ?? "5432").trim();
    u.username = (env.SUPABASE_DB_USER ?? "postgres").trim();
    u.password = env.SUPABASE_DB_PASSWORD;
    u.pathname = `/${(env.SUPABASE_DB_NAME ?? "postgres").trim()}`;
    if (env.SUPABASE_DB_SSLMODE) u.searchParams.set("sslmode", env.SUPABASE_DB_SSLMODE.trim());
    return u.toString();
  }
  if (!env.DATABASE_URL) throw new Error("Set DATABASE_URL (local), or SUPABASE_PROJECT_REF + SUPABASE_DB_PASSWORD");
  return env.DATABASE_URL;
}
