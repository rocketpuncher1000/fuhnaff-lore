import assert from "node:assert/strict";
import { test } from "node:test";
import * as cheerio from "cheerio";
import { entryToRow, normalizeGame, rowToEntry, toEntries } from "../lib/lore/normalize.mjs";
import { readSnapshot } from "../lib/lore/snapshot.mjs";
import { deriveAppearsIn, extractDescriptions, gameTags } from "../lib/lore/wiki.mjs";
import { resizedImage } from "../lib/lore/pictures.mjs";
import { buildIndex } from "../src/lib/lore.ts";

const snapshot = readSnapshot();
const byId = new Map(snapshot.map((e) => [e.id, e]));

test("the series-wide wiki category is not the first game", () => {
  assert.deepEqual(deriveAppearsIn(["FNaF SB: Bots", "Five Nights at Freddy's: Characters"]), ["Security Breach"]);
  assert.deepEqual(deriveAppearsIn(["FNaF1: Bots", "FNaF2: Bots"]), ["FNaF 1", "FNaF 2"]);
});

test("debut text becomes a clean game label", () => {
  assert.equal(normalizeGame("Five Nights at Freddy's 4, (Halloween Edition)"), "FNaF 4");
  assert.equal(normalizeGame("Five Nights at Freddy's 2 (Mention only), Five Nights at Freddy's 3 (Minigames only)"), "FNaF 2");
  assert.equal(normalizeGame("Five Nights at Freddy's: Sister Location"), "Sister Location");
  assert.deepEqual(gameTags("Five Nights at Freddy's"), ["FNaF 1"]);
  assert.deepEqual(gameTags("Freddy in Space 2"), []);
});

test("descriptions skip nav bars and keep the opening paragraphs", () => {
  const long = "This sentence has more than eight words in it, number";
  const $ = cheerio.load(
    `<div class="mw-parser-output"><p>FNaF2 • FNaF SL • UCN • and more words to pass</p><p>${long} one.</p><p>Short.</p><p>${long} two.</p></div>`
  );
  assert.deepEqual(extractDescriptions($), {
    shortDescription: `${long} one.`,
    longDescription: `${long} one.\n\n${long} two.`,
  });
});

test("same name in two categories keeps two entries", () => {
  const base = { name: "Five Nights at Freddy's 2", shortDescription: "x" };
  const entries = toEntries({
    characters: [], places: [], books: [],
    movies: [{ ...base, category: "movie", releaseDate: "June 24, 2024[2]" }],
    games: [{ ...base, category: "game" }],
  });
  assert.deepEqual(entries.map((e) => e.id), ["movie/five-nights-at-freddys-2", "game/five-nights-at-freddys-2"]);
  assert.equal(entries[0].releaseDate, "June 24, 2024");
});

test("snapshot is complete and survives a trip through a database row", () => {
  assert.ok(snapshot.length > 300);
  assert.equal(byId.size, snapshot.length);
  for (const entry of snapshot) assert.deepEqual(rowToEntry(entryToRow(entry)), entry);
  assert.ok(!byId.get("character/roxanne-wolf").appearsIn.includes("FNaF 1"));
  assert.ok(byId.get("character/freddy-fazbear").appearsIn.includes("FNaF 1"));
});

test("text links to the right entries", () => {
  const card = (id, name, appearsIn = []) => ({ id, name, category: id.split("/")[0], appearsIn, shortDescription: "" });
  const freddy = card("character/freddy", "Freddy Fazbear");
  const self = card("character/self", "Self", ["B"]);
  const officeA = card("place/a", "The Office (A)", ["A"]);
  const officeB = card("place/b", "The Office (B)", ["B"]);
  const { link } = buildIndex([freddy, self, officeA, officeB]);
  const linked = (text) => link(text, self).filter((p) => p.card).map((p) => p.card.id);
  assert.deepEqual(linked("Freddy Fazbear's Pizza is a place."), []);
  assert.deepEqual(linked("Freddy Fazbear's hat is black."), ["character/freddy"]);
  assert.deepEqual(linked("Self walks into The Office."), ["place/b"]);
  const text = "Freddy Fazbear meets Self.";
  assert.equal(link(text, self).map((p) => p.text).join(""), text);
});

test("images are requested at card size", () => {
  assert.equal(
    resizedImage("https://x/a.png/revision/latest?cb=1", 440),
    "https://x/a.png/revision/latest/scale-to-width-down/440?cb=1"
  );
});
