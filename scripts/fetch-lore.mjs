// Refreshes lib/lore/snapshot.json from the FNAF Fandom wiki.
// Run with: npm run fetch:lore
//
// Entries the wiki didn't return this time are kept, so a page that fails to
// load can't drop a card. Delete an entry from the file by hand to remove it.
import { writeFile } from "node:fs/promises";
import * as manifest from "../lib/lore/manifest.mjs";
import { CATEGORIES, toEntries } from "../lib/lore/normalize.mjs";
import { readSnapshot } from "../lib/lore/snapshot.mjs";
import { fetchLoreData } from "../lib/lore/wiki.mjs";

console.log("Discovering lore from the wiki's categories...");
const fresh = toEntries(await fetchLoreData(manifest));
const freshIds = new Set(fresh.map((e) => e.id));
const kept = readSnapshot().filter((e) => !freshIds.has(e.id));
const entries = CATEGORIES.flatMap((c) => [...fresh, ...kept].filter((e) => e.category === c));

await writeFile(new URL("../lib/lore/snapshot.json", import.meta.url), `${JSON.stringify(entries, null, 1)}\n`);
console.log(`Wrote ${entries.length} entries (${fresh.length} from the wiki, ${kept.length} kept from before).`);
