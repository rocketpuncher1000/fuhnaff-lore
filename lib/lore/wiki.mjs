// Auto-discovers lore pages (characters, places, movies, books, games) from
// the FNAF Fandom wiki's own categories and extracts structured data from
// each page's rendered Portable Infobox (Fandom's infobox extension) —
// reliable regardless of which underlying wikitext template built it. Used
// by the daily sync (api/sync.js) and scripts/fetch-lore.mjs.
//
// Content pulled here is CC BY-SA per Fandom's licensing terms
// (https://www.fandom.com/licensing) — the site attributes this in its footer.
import * as cheerio from "cheerio";
import { normalizeGame } from "./normalize.mjs";

const WIKI = process.env.LORE_WIKI_BASE_URL ?? "https://freddy-fazbears-pizza.fandom.com";
const USER_AGENT = process.env.LORE_USER_AGENT ?? "fnaf-cards-lore-fetch/1.0 (github.com/cmosqueda/fuhnaff-lore)";

// Maps the wiki's per-game category prefixes (e.g. "Category:FNaF2: Bots")
// to a readable game label. Unrecognized prefixes fall back to the raw
// prefix text, so new games/series still show up, just less prettified
// until added here.
const GAME_LABELS = {
  FNaF1: "FNaF 1",
  FNaF2: "FNaF 2",
  FNaF3: "FNaF 3",
  FNaF4: "FNaF 4",
  FFPS: "Pizzeria Simulator",
  "FNaF SL": "Sister Location",
  "FNaF World": "FNaF World",
  UCN: "Ultimate Custom Night",
  "FNaF HW": "Help Wanted",
  "FNaF HW2": "Help Wanted 2",
  "FNaF AR": "AR: Special Delivery",
  "FNaF SD": "AR: Special Delivery",
  "FNaF SB": "Security Breach",
  "FNaF SotM": "Secret of the Mimic",
  "FNaF ItP": "Into the Pit",
  "FNaF Film": "Movie",
  "FNaF2 Film": "Movie",
  "Novel Trilogy": "Novel Trilogy",
  "Fazbear Frights": "Fazbear Frights",
};

const MAX_RETRIES = 3;

// Every request takes the next free slot, this far apart, across all
// categories. Unpaced, a full sync got blocked by the wiki partway through.
const REQUEST_GAP_MS = 120;
let nextSlot = 0;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForSlot() {
  const now = Date.now();
  const slot = Math.max(now, nextSlot);
  nextSlot = slot + REQUEST_GAP_MS;
  if (slot > now) await sleep(slot - now);
}

async function wikiFetch(params) {
  const url = `${WIKI}/api.php?${new URLSearchParams({ format: "json", ...params })}`;
  let res;
  for (let attempt = 0; ; attempt++) {
    await waitForSlot();
    res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
    // The wiki answers 429 when asked too quickly: wait as told, or 2s, 4s, 8s.
    if (res.status !== 429 || attempt === MAX_RETRIES) break;
    const seconds = Number(res.headers.get("retry-after")) || 2 ** (attempt + 1);
    await sleep(Math.min(seconds, 15) * 1000);
  }
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  const data = await res.json();
  if (data.error) throw new Error(`${url} -> ${data.error.info}`);
  return data;
}

async function fetchCategoryMembers(category) {
  const data = await wikiFetch({
    action: "query",
    list: "categorymembers",
    cmtitle: `Category:${category}`,
    cmlimit: "500",
    cmnamespace: "0",
  });
  return data.query.categorymembers.map((m) => m.title);
}

async function fetchParsedPage(title) {
  const data = await wikiFetch({ action: "parse", page: title, prop: "text", redirects: "1" });
  return { title: data.parse.title, html: data.parse.text["*"] };
}

// Categories and main image for many pages at once (the API takes 50 titles a
// call), which keeps a full sync to roughly one request per page.
//
// The image is MediaWiki's own "page image" pick (via the PageImages
// extension): far more consistent than grabbing the first image out of an
// infobox gallery, which can land on an arbitrary pose rather than the
// canonical render.
async function fetchPageMeta(titles) {
  const meta = new Map(titles.map((title) => [title, { categories: [], image: "" }]));
  for (let i = 0; i < titles.length; i += 50) {
    const params = {
      action: "query",
      titles: titles.slice(i, i + 50).join("|"),
      prop: "categories|pageimages",
      cllimit: "500",
      piprop: "original",
      pilimit: "50",
    };
    // Long category lists arrive over several responses.
    for (let more = {}; more; ) {
      const data = await wikiFetch({ ...params, ...more });
      for (const page of Object.values(data.query?.pages ?? {})) {
        const entry = meta.get(page.title);
        if (!entry) continue;
        entry.categories.push(...(page.categories ?? []).map((c) => c.title.replace(/^Category:/, "")));
        entry.image ||= page.original?.source ?? "";
      }
      more = data.continue;
    }
  }
  return meta;
}

// Umbrella/meta category prefixes that technically match the "X: Bots"
// pattern but aren't an actual game — filtered out of appearsIn entirely.
// "Five Nights at Freddy's" is the whole series here, not the first game
// (that one is "FNaF1"); reading it as FNaF 1 mislabelled nearly every card.
const NON_GAME_PREFIXES = new Set(["Core FNaF Series", "Core Series", "Five Nights at Freddy's"]);

// Turns a page's raw category tags into a de-duplicated, readable list of
// games it's associated with, e.g. ["FNaF1: Bots", "FNaF2: Bots"] -> ["FNaF 1", "FNaF 2"].
export function deriveAppearsIn(categories) {
  const labels = new Set();
  for (const cat of categories) {
    const match = cat.match(/^(.+?):\s*(Bots|Characters|Locations)$/);
    if (match && !NON_GAME_PREFIXES.has(match[1])) labels.add(GAME_LABELS[match[1]] ?? match[1]);
  }
  return [...labels];
}

// Reads every `data-source` field out of the page's Portable Infobox
// (works the same whether the underlying template is Infobox Bot, Location,
// or a bespoke per-page wrapper template — Fandom renders them identically).
function readInfobox($) {
  const infobox = $("aside.portable-infobox").first();
  if (infobox.length === 0) return null;

  const fields = {};
  infobox.find("[data-source]").each((_, el) => {
    const key = $(el).attr("data-source");
    const valueEl = $(el).find(".pi-data-value").first();
    const target = valueEl.length ? valueEl : $(el);
    target.find("br").replaceWith(", ");
    const text = target
      .text()
      .trim()
      .replace(/\s*,\s*/g, ", ")
      .replace(/\s+/g, " ");
    if (key && text) fields[key] = text;
  });

  return { fields };
}

// Pulls the opening prose paragraphs, skipping the infobox, nav bars
// (e.g. "FNaF2 • FNaF SL • UCN"), and other boilerplate. The first one is the
// card's summary; up to MAX_PARAGRAPHS together make the full-screen text.
const MAX_PARAGRAPHS = 2; // more mostly adds costume detail and doubles the download

export function extractDescriptions($) {
  $("aside.portable-infobox, table, .mw-empty-elt, dl, sup.reference").remove();
  $('[class*="quick-answer"], [class^="trfc"]').remove();

  const paragraphs = $(".mw-parser-output")
    .first()
    .children("p")
    .toArray()
    .map((el) => $(el).text().trim().replace(/\s+/g, " "))
    .filter((text) => text.split(" ").filter(Boolean).length >= 8 && !text.includes("•"))
    .slice(0, MAX_PARAGRAPHS);

  return {
    shortDescription: paragraphs[0] ?? "",
    ...(paragraphs.length > 1 ? { longDescription: paragraphs.join("\n\n") } : {}),
  };
}

function cleanLocation(locationText) {
  return locationText.replace(/\s*\([^)]*\)\s*$/, "").trim();
}

// Runs `fn` over `items` with at most `limit` in flight at once. With the
// character/place scope now spanning 10 games, a candidate list can run to
// several hundred pages — firing a fetch (or three) per page all at once
// exhausted the connection pool and crashed with a timeout. Fandom's own
// scraping guidance also asks for exactly this: don't hammer it with
// thousands of simultaneous requests.
async function mapWithConcurrency(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

const FETCH_CONCURRENCY = 3; // per category, and five categories run together

// Fetches candidate pages for `categories`, drops anything whose title
// matches `excludePatterns` or is in `exclude`, then filters to pages whose
// infobox has every field in `requiredFields` — that's what separates a
// real subject page from a group/overview article (e.g. "Classic
// Animatronics") or, for games/books, noise like demos and bundles.
async function discoverPages({ categories, exclude, excludePatterns, requiredFields }) {
  const titleSets = await Promise.all(categories.map(fetchCategoryMembers));
  const titles = [...new Set(titleSets.flat())].filter(
    (t) => !exclude.includes(t) && !(excludePatterns ?? []).some((re) => re.test(t)),
  );

  const meta = await fetchPageMeta(titles);
  const pages = await mapWithConcurrency(titles, FETCH_CONCURRENCY, async (title) => {
    let fetched;
    if (Date.now() > deadline) return null; // the next sync picks it up
    try {
      fetched = await fetchParsedPage(title);
    } catch (err) {
      // One broken page shouldn't cost the other few hundred.
      console.warn(`Skipping "${title}": ${err.message}`);
      return null;
    }
    const { title: resolvedTitle, html } = fetched;
    const { categories: pageCategories, image } = meta.get(title);
    const $ = cheerio.load(html);
    const infobox = readInfobox($);
    if (!infobox || !requiredFields.every((field) => infobox.fields[field])) return null;
    return { title: resolvedTitle, $, infobox, image, appearsIn: deriveAppearsIn(pageCategories) };
  });

  return pages.filter(Boolean);
}

// Tags a game's own card with its label, so filtering by "FNaF 2" also shows
// the game itself. Spin-offs without a filter label stay untagged.
const KNOWN_GAMES = new Set(Object.values(GAME_LABELS));

export function gameTags(title) {
  const label = normalizeGame(title);
  return KNOWN_GAMES.has(label) ? [label] : [];
}

function applyOverride(title, overrides) {
  return overrides[title] ?? {};
}

export async function discoverCharacters(categories, overrides, exclude) {
  const pages = await discoverPages({ categories, exclude, requiredFields: ["debut"] });
  return pages.map(({ title, $, infobox, image, appearsIn }) => {
    const override = applyOverride(title, overrides);
    return {
      name: override.displayName ?? title,
      category: "character",
      game: normalizeGame(infobox.fields.debut),
      type: "animatronic",
      appearsIn,
      image,
      ...extractDescriptions($),
    };
  });
}

export async function discoverPlaces(categories, overrides, exclude) {
  const pages = await discoverPages({ categories, exclude, requiredFields: ["debut"] });
  return pages.map(({ title, $, infobox, image, appearsIn }) => {
    const override = applyOverride(title, overrides);
    return {
      name: override.displayName ?? title,
      category: "place",
      location: infobox.fields.location ? cleanLocation(infobox.fields.location) : "Unknown",
      appearsIn,
      image,
      ...extractDescriptions($),
    };
  });
}

export async function discoverMovies(categories, overrides, exclude, excludePatterns) {
  const pages = await discoverPages({
    categories,
    exclude,
    excludePatterns,
    requiredFields: ["release_date", "directed_by"],
  });
  return pages.map(({ title, $, infobox, image }) => {
    const override = applyOverride(title, overrides);
    return {
      name: override.displayName ?? infobox.fields.title1 ?? title,
      category: "movie",
      releaseDate: infobox.fields.release_date,
      image,
      ...extractDescriptions($),
    };
  });
}

export async function discoverBooks(categories, overrides, exclude, excludePatterns) {
  const pages = await discoverPages({
    categories,
    exclude,
    excludePatterns,
    requiredFields: ["release", "author"],
  });
  return pages.map(({ title, $, infobox, image }) => {
    const override = applyOverride(title, overrides);
    return {
      name: override.displayName ?? title,
      category: "book",
      author: infobox.fields.author,
      image,
      ...extractDescriptions($),
    };
  });
}

export async function discoverGames(categories, overrides, exclude, excludePatterns) {
  const pages = await discoverPages({
    categories,
    exclude,
    excludePatterns,
    requiredFields: ["release", "dev"],
  });
  return pages.map(({ title, $, infobox, image }) => {
    const override = applyOverride(title, overrides);
    return {
      name: override.displayName ?? title,
      category: "game",
      appearsIn: gameTags(title),
      releaseDate: infobox.fields.release,
      image,
      ...extractDescriptions($),
    };
  });
}

// `timeLimitMs` stops asking for further pages after that long, so a slow
// wiki yields a partial result instead of a killed function and nothing.
let deadline = Infinity;

export async function fetchLoreData(config, { timeLimitMs = Infinity } = {}) {
  deadline = Date.now() + timeLimitMs;
  const [characters, places, movies, books, games] = await Promise.all([
    discoverCharacters(config.characterCategories, config.characterOverrides ?? {}, config.characterExclude ?? []),
    discoverPlaces(config.placeCategories, config.placeOverrides ?? {}, config.placeExclude ?? []),
    discoverMovies(
      config.movieCategories,
      config.movieOverrides ?? {},
      config.movieExclude ?? [],
      config.movieExcludePatterns,
    ),
    discoverBooks(
      config.bookCategories,
      config.bookOverrides ?? {},
      config.bookExclude ?? [],
      config.bookExcludePatterns,
    ),
    discoverGames(
      config.gameCategories,
      config.gameOverrides ?? {},
      config.gameExclude ?? [],
      config.gameExcludePatterns,
    ),
  ]);
  return { characters, places, movies, books, games };
}
