// GET /api/sync: refreshes the database from the wiki. Vercel calls it once a
// day (see vercel.json) and sends CRON_SECRET as a bearer token; without that
// variable set, the route refuses everyone.
import { getPool, hasDatabase } from "../lib/db/client.mjs";
import { upsertEntries } from "../lib/db/lore.mjs";
import * as manifest from "../lib/lore/manifest.mjs";
import { withMedia } from "../lib/lore/media.mjs";
import { warmPictures } from "../lib/lore/pictures.mjs";
import { toEntries } from "../lib/lore/normalize.mjs";
import { fetchLoreData } from "../lib/lore/wiki.mjs";

// About 450 paced requests, so roughly a minute. 300s is the most the Hobby
// plan allows with Fluid compute, the default for new Vercel projects.
export const config = { maxDuration: 300 };

// Vercel keeps a picture for 31 days. Checking a seventh of them a day renews
// each within a week and uses little of the free allowance.
async function warmTodaysPictures(entries) {
  const site = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (!site) return null;
  const today = Math.floor(Date.now() / 86_400_000) % 7;
  const urls = withMedia(entries).map((e) => e.image).filter((url, i) => url && i % 7 === today);
  return warmPictures(`https://${site}`, urls, { timeLimitMs: 45_000 });
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  if (!hasDatabase) {
    res.status(503).json({ error: "DATABASE_URL is not set" });
    return;
  }

  try {
    const entries = toEntries(await fetchLoreData(manifest, { timeLimitMs: 220_000 }));
    if (entries.length === 0) throw new Error("The wiki returned no entries");
    const written = await upsertEntries(getPool(), entries);
    res.status(200).json({ found: entries.length, written, pictures: await warmTodaysPictures(entries) });
  } catch (err) {
    console.error(err);
    res.status(502).json({ error: "Sync failed; the database was left as it was" });
  }
}
