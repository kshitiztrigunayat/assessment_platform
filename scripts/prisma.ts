// Runs the Prisma CLI with DATABASE_URL built from DB_* parts when those are set.
//   tsx scripts/prisma.ts migrate deploy
import { spawnSync } from "node:child_process";
import { databaseUrl } from "../lib/db-url";

const r = spawnSync("npx", ["prisma", ...process.argv.slice(2)], { stdio: "inherit", env: { ...process.env, DATABASE_URL: databaseUrl() } });
process.exit(r.status ?? 1);
