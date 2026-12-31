// One small Postgres pool per function instance, as Neon recommends on
// Vercel: https://neon.com/docs/guides/vercel-connection-methods
import { attachDatabasePool } from "@vercel/functions";
import pg from "pg";

const connectionString = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;

export const hasDatabase = Boolean(connectionString);

let pool;

export function getPool() {
  if (!hasDatabase) throw new Error("DATABASE_URL is not set");
  if (!pool) {
    pool = new pg.Pool({ connectionString, max: 5, connectionTimeoutMillis: 8000 });
    pool.on("error", (err) => console.error("Idle database connection failed:", err.message));
    attachDatabasePool(pool);
  }
  return pool;
}
