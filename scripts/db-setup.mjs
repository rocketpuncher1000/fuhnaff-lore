// Creates the tables and adds any snapshot entries the database doesn't have.
// Runs before every Vercel build, and by hand with: npm run db:setup
// Never fails a deploy: the site can run from the snapshot.
import { readFile } from "node:fs/promises";
import { getPool, hasDatabase } from "../lib/db/client.mjs";
import { seedEntries } from "../lib/db/lore.mjs";
import { readSnapshot } from "../lib/lore/snapshot.mjs";

if (!hasDatabase) {
  console.log("db-setup: DATABASE_URL is not set, skipping. The site will use the saved snapshot.");
} else {
  const pool = getPool();
  try {
    await pool.query(await readFile(new URL("../lib/db/schema.sql", import.meta.url), "utf8"));
    console.log(`db-setup: tables ready, ${await seedEntries(pool, readSnapshot())} entries added.`);
  } catch (err) {
    console.error("db-setup: FAILED, the site will use the saved snapshot until this is fixed.", err);
  } finally {
    await pool.end();
  }
}
