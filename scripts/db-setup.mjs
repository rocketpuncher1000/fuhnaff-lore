// Creates the tables and adds any snapshot entries the database doesn't have,
// then writes public/lore.json and public/lore-long.json, the copies the site shows
// while /api/lore loads.
// Runs before every Vercel build, and by hand with: npm run db:setup
// Never fails a deploy: the site can run from the snapshot.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { getPool, hasDatabase } from "../lib/db/client.mjs";
import { listEntries, seedEntries } from "../lib/db/lore.mjs";
import { withMedia } from "../lib/lore/media.mjs";
import { readSnapshot } from "../lib/lore/snapshot.mjs";

let entries = readSnapshot();

if (!hasDatabase) {
  console.log("db-setup: DATABASE_URL is not set, skipping. The site will use the saved snapshot.");
} else {
  const pool = getPool();
  try {
    await pool.query(await readFile(new URL("../lib/db/schema.sql", import.meta.url), "utf8"));
    console.log(`db-setup: tables ready, ${await seedEntries(pool, readSnapshot())} entries added.`);
    entries = await listEntries(pool);
  } catch (err) {
    console.error("db-setup: FAILED, the site will use the saved snapshot until this is fixed.", err);
  } finally {
    await pool.end();
  }
}

// The same two parts as /api/lore.
const json = JSON.stringify({ source: "build", entries: withMedia(entries).map((e) => ({ ...e, longDescription: undefined })) });
const long = Object.fromEntries(entries.filter((e) => e.longDescription).map((e) => [e.id, e.longDescription]));
await mkdir(new URL("../public/", import.meta.url), { recursive: true });
await writeFile(new URL("../public/lore.json", import.meta.url), json);
await writeFile(new URL("../public/lore-long.json", import.meta.url), JSON.stringify({ long }));
