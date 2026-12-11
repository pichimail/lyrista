import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { browserPreview } from "@/lib/preview-mode";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl && !browserPreview) {
  throw new Error("DATABASE_URL is required");
}

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

export const pool =
  globalForDb.__arenaNextJsPostgresqlPool ??
  new Pool({
    connectionString: browserPreview ? "postgresql://disabled:disabled@127.0.0.1:1/disabled" : databaseUrl,
    connectionTimeoutMillis: 1000,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.__arenaNextJsPostgresqlPool = pool;
}

export const db = drizzle(pool);
