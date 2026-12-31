// Shared shape + cleanup for lore entries. Everything that enters the
// database or the saved snapshot goes through toEntries(), so the API, the
// sync job and the fallback all agree on ids and game labels.

export const CATEGORIES = ["character", "place", "movie", "book", "game"];

const NO_DESCRIPTION = "(no description found)";

// "Five Nights at Freddy's: The Silver Eyes" -> "five-nights-at-freddys-the-silver-eyes"
export function slugify(text) {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f'’]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// The category is part of the id because names repeat across categories
// ("Five Nights at Freddy's 2" is both a game and a movie).
export function entryId(category, name) {
  return `${category}/${slugify(name)}`;
}

// Turns an infobox debut or a game's title into the label used by the filter.
// "Five Nights at Freddy's 4, (Halloween Edition)" -> "FNaF 4"
export function normalizeGame(text) {
  if (!text) return "Unknown";
  const first = text
    .replace(/\s*,?\s*\([^)]*\)/g, "")
    .split(/,\s*/)[0]
    .trim();
  if (first === "Five Nights at Freddy's") return "FNaF 1";
  if (first === "Freddy Fazbear's Pizzeria Simulator") return "Pizzeria Simulator";
  const numbered = first.match(/^Five Nights at Freddy's\s+(\d+)$/);
  if (numbered) return `FNaF ${numbered[1]}`;
  const subtitled = first.match(/^Five Nights at Freddy's(?::| (?=AR:))\s*(.+)$/);
  return subtitled ? subtitled[1] : first || "Unknown";
}

const stripFootnotes = (text) => text?.replace(/\[\d+\]/g, "").trim();

// { characters, places, movies, books, games } -> one flat list with ids.
export function toEntries(data) {
  const all = [data.characters, data.places, data.movies, data.books, data.games].flat();
  const byId = new Map();
  for (const raw of all) {
    const entry = { id: entryId(raw.category, raw.name), ...raw, appearsIn: raw.appearsIn ?? [] };
    if (entry.releaseDate) entry.releaseDate = stripFootnotes(entry.releaseDate);
    if (entry.shortDescription === NO_DESCRIPTION) entry.shortDescription = "";
    if (!byId.has(entry.id)) byId.set(entry.id, entry);
  }
  return [...byId.values()];
}

// Category-specific fields live in one jsonb column, so a new kind of entry
// doesn't need a migration.
const BASE_FIELDS = new Set(["id", "name", "category", "appearsIn", "image", "shortDescription", "longDescription"]);

export function entryToRow(entry) {
  return {
    id: entry.id,
    name: entry.name,
    category: entry.category,
    appears_in: entry.appearsIn ?? [],
    image: entry.image ?? "",
    short_description: entry.shortDescription ?? "",
    long_description: entry.longDescription ?? "",
    details: Object.fromEntries(Object.entries(entry).filter(([key]) => !BASE_FIELDS.has(key))),
  };
}

export function rowToEntry(row) {
  return {
    ...row.details,
    id: row.id,
    name: row.name,
    category: row.category,
    appearsIn: row.appears_in,
    image: row.image,
    shortDescription: row.short_description,
    ...(row.long_description ? { longDescription: row.long_description } : {}),
  };
}
