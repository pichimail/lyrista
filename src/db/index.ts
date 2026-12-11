import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { databaseEnabled } from "@/lib/preview-mode";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl && process.env.VERCEL !== "1" && process.env.LYRISTA_BROWSER_PREVIEW !== "1") {
  throw new Error("DATABASE_URL is required");
}

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

export const pool =
  globalForDb.__arenaNextJsPostgresqlPool ??
  new Pool({
    connectionString: databaseEnabled ? databaseUrl : "postgresql://disabled:disabled@127.0.0.1:1/disabled",
    connectionTimeoutMillis: 8000,
    max: 3,
    idleTimeoutMillis: 30000,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.__arenaNextJsPostgresqlPool = pool;
}

export const db = drizzle(pool);
