// GET /api/lore            -> { source, entries }, without the long text
// GET /api/lore?part=long  -> { long: { [entryId]: longDescription } }
//
// Two parts so cards can show before the long text, over half the download,
// arrives. Entries come from Neon. Vercel's CDN holds the answer for
// five minutes, so the database sees a handful of reads an hour no matter how
// many people visit. Falls back to the saved snapshot if the database is
// missing, empty or down.
import { getPool, hasDatabase } from "../lib/db/client.mjs";
import { listEntries } from "../lib/db/lore.mjs";
import { withMedia } from "../lib/lore/media.mjs";
import { readSnapshot } from "../lib/lore/snapshot.mjs";

function pick(req, source, entries) {
  if (new URL(req.url, "http://localhost").searchParams.get("part") === "long") {
    return { long: Object.fromEntries(entries.filter((e) => e.longDescription).map((e) => [e.id, e.longDescription])) };
  }
  // JSON leaves out undefined values.
  return { source, entries: withMedia(entries).map((e) => ({ ...e, longDescription: undefined })) };
}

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
        res.status(200).json(pick(req, "database", entries));
        return;
      }
      console.warn("lore_entries is empty; serving the snapshot");
    } catch (err) {
      console.error("Database read failed; serving the snapshot:", err);
    }
  }

  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=60");
  res.status(200).json(pick(req, "snapshot", readSnapshot()));
}
