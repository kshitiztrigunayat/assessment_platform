/**
 * Database connection string: a standard PostgreSQL URL in DATABASE_URL (e.g. AWS RDS / Aurora PostgreSQL).
 *   postgresql://USER:PASSWORD@HOST:5432/DBNAME?sslmode=require
 * URL-encode special characters in the password (e.g. @ -> %40).
 */
export function databaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  if (!env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  return env.DATABASE_URL;
}
