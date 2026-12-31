// GET /api/lore: every entry, from Neon. Vercel's CDN holds the answer for
// five minutes, so the database sees a handful of reads an hour no matter how
// many people visit. Falls back to the saved snapshot if the database is
// missing, empty or down.
import { getPool, hasDatabase } from "../lib/db/client.mjs";
import { listEntries } from "../lib/db/lore.mjs";
import { readSnapshot } from "../lib/lore/snapshot.mjs";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  if (hasDatabase) {
    try {
      const entries = await listEntries(getPool());
      if (entries.length > 0) {
        res.setHeader("Cache-Control", "public, max-age=0, s-maxage=300, stale-while-revalidate=86400");
        res.status(200).json({ source: "database", entries });
        return;
      }
      console.warn("lore_entries is empty; serving the snapshot");
    } catch (err) {
      console.error("Database read failed; serving the snapshot:", err);
    }
  }

  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=60");
  res.status(200).json({ source: "snapshot", entries: readSnapshot() });
}
