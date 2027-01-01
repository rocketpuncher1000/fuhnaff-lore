// Makes Vercel's copy of every picture ahead of visitors. The daily sync keeps
// them fresh after that, so this is for a new deployment or many new cards.
// Run with: npm run warm:pictures -- https://your-site.vercel.app
//
// Uses about 1,000 of the Hobby plan's 5,000 monthly image transformations
// when nothing is stored yet, and none for copies that already exist.
import { warmPictures } from "../lib/lore/pictures.mjs";

const site = process.argv[2];
if (!site) {
  console.error("Usage: npm run warm:pictures -- https://your-site.vercel.app");
  process.exit(1);
}
const { entries } = await (await fetch(new URL("/api/lore", site))).json();
const urls = [...new Set(entries.map((e) => e.image).filter(Boolean))];
console.log(`${urls.length} pictures:`, await warmPictures(site, urls, { timeLimitMs: 600_000 }));
