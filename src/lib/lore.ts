import type { LoreCardData } from "@/types/lore";
import { withMedia } from "../../lib/lore/media.mjs";
import { resizedImage, vercelImage } from "../../lib/lore/pictures.mjs";

async function getEntries(url: string): Promise<LoreCardData[]> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const { entries } = (await res.json()) as { entries: LoreCardData[] };
  if (!entries?.length) throw new Error(`${url}: no entries`);
  return entries;
}

// Calls `show` with the archive as soon as any copy of it arrives, and again
// if the live copy turns out to be different.
//
// /lore.json is written at build time and sits on Vercel's CDN, so it's there
// in a moment. /api/lore has the latest edits, but after a quiet spell it has
// to wake the function and the database, which takes seconds.
export async function loadLore(show: (entries: LoreCardData[]) => void): Promise<LoreCardData[]> {
  let live: LoreCardData[] | undefined;
  let built: LoreCardData[] | undefined;
  const fromBuild = getEntries(`${import.meta.env.BASE_URL}lore.json`).then((entries) => {
    built = entries;
    if (!live) show(entries);
    return entries;
  });
  fromBuild.catch(() => {}); // handled below, once the live copy has settled

  try {
    live = await getEntries("/api/lore");
    if (built && JSON.stringify(built) === JSON.stringify(live)) return built;
    show(live);
    return live;
  } catch (err) {
    console.warn("Live archive unavailable:", err);
    return fromBuild.catch(async () => {
      // Neither copy (vite dev, GitHub Pages). The saved one is its own
      // chunk, so visitors only download it when it's needed.
      const saved = (await import("../../lib/lore/snapshot.json")).default as unknown as LoreCardData[];
      const snapshot = withMedia(saved);
      show(snapshot);
      return snapshot;
    });
  }
}

type LongText = Record<string, string>;

// The longer text shown on an opened card, by entry id. Calls `show` the same
// way loadLore does: the build's copy first, then the live one if it differs.
export async function loadLongText(show: (long: LongText) => void): Promise<void> {
  const get = async (url: string) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
    const { long } = (await res.json()) as { long?: LongText };
    if (!long) throw new Error(`${url}: no long text`);
    return long;
  };
  let live: LongText | undefined;
  const fromBuild = get(`${import.meta.env.BASE_URL}lore-long.json`).then((long) => {
    if (!live) show(long);
    return long;
  });
  const fromApi = get("/api/lore?part=long").then(async (long) => {
    live = long;
    const built = await fromBuild.catch(() => undefined);
    if (!built || JSON.stringify(built) !== JSON.stringify(long)) show(long);
  });
  // Fails only when neither copy loads.
  await Promise.any([fromBuild, fromApi]);
}

export function withLongText(entries: LoreCardData[], long: LongText): LoreCardData[] {
  return entries.map((e) => (long[e.id] ? { ...e, longDescription: long[e.id] } : e));
}

// Release order, for the game filter. Labels missing here sort last.
const GAME_ORDER = [
  "FNaF 1",
  "FNaF 2",
  "FNaF 3",
  "FNaF 4",
  "FNaF World",
  "Sister Location",
  "Pizzeria Simulator",
  "Ultimate Custom Night",
  "Help Wanted",
  "AR: Special Delivery",
  "Security Breach",
  "Help Wanted 2",
  "Into the Pit",
  "Secret of the Mimic",
];

export function gamesIn(cards: LoreCardData[]): string[] {
  const rank = (game: string) => (GAME_ORDER.indexOf(game) + 1 || GAME_ORDER.length + 1);
  return [...new Set(cards.flatMap((c) => c.appearsIn))].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

// ---- pictures ----

// Where to try loading a picture from, best first. On Vercel that's its image
// resizer: it turns Fandom's picture into WebP once and keeps it on Vercel's
// CDN for a month, close to the visitor. Then Fandom's own resized copy, then
// the original. A failure moves on to the next (FeedImage does this), so a
// picture still shows if Vercel's free allowance runs out or Fandom refuses it.
export function imageSources(url: string, width: number, onVercel = __VERCEL_IMAGES__): string[] {
  if (!onVercel) return [resizedImage(url, width), url];
  return [vercelImage(url, width), resizedImage(url, width), url];
}

// Starts downloading pictures the visitor is likely to look at next, at the
// same address FeedImage will ask for, so the browser has them cached.
// Waits until the browser is idle so it never slows what's on screen.
export function preloadImages(urls: (string | undefined)[], width: number): () => void {
  const sources = [...new Set(urls.filter((u): u is string => !!u))].map((u) => imageSources(u, width)[0]);
  if (sources.length === 0 || typeof window === "undefined") return () => {};
  // Data Saver on: don't fetch anything they haven't asked for.
  if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return () => {};
  let images: HTMLImageElement[] = [];
  const start = () => {
    images = sources.map((src) => {
      const img = new Image();
      img.decoding = "async";
      img.src = src;
      return img;
    });
  };
  const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 300));
  const cancelIdle = window.cancelIdleCallback ?? window.clearTimeout;
  const handle = idle(start);
  return () => {
    cancelIdle(handle);
    // Stops downloads that haven't finished; finished ones stay cached.
    for (const img of images) img.removeAttribute("src");
  };
}

// ---- cross-links between entries ----

export type TextPart = { text: string; card?: LoreCardData };

export type LoreIndex = {
  byId: Map<string, LoreCardData>;
  link: (text: string, self: LoreCardData) => TextPart[];
  related: (card: LoreCardData) => LoreCardData[];
};

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// "Balloon Boy (BB)" and "The Office (FNaF2)" are written without the suffix.
const mentionName = (name: string) => name.replace(/\s*\([^)]*\)$/, "");

export function buildIndex(cards: LoreCardData[]): LoreIndex {
  const byName = new Map<string, LoreCardData[]>();
  for (const card of cards) {
    const name = mentionName(card.name);
    byName.set(name, [...(byName.get(name) ?? []), card]);
  }

  // Longest first, so "Five Nights at Freddy's 2" wins over "Five Nights at
  // Freddy's". The lookahead stops "Freddy Fazbear" from matching inside
  // "Freddy Fazbear's Pizza" and "FNaF World" inside "FNaF Worlds".
  const names = [...byName.keys()].sort((a, b) => b.length - a.length).map(escapeRegExp);
  const pattern = names.length
    ? new RegExp(`(?<![\\w'’])(?:${names.join("|")})(?![\\w]|['’]s [A-Z]|:| \\d)`, "g")
    : null;

  // Several cards can share a name ("Parts/Service" exists in four games).
  // Prefer one from the same game, then the most specific kind of card.
  const resolve = (name: string, self: LoreCardData) => {
    const options = byName.get(name) ?? [];
    if (options.includes(self)) return undefined;
    return options.find((c) => c.appearsIn.some((g) => self.appearsIn.includes(g))) ?? options[0];
  };

  const link: LoreIndex["link"] = (text, self) => {
    if (!pattern) return [{ text }];
    const parts: TextPart[] = [];
    let last = 0;
    for (const match of text.matchAll(pattern)) {
      const card = resolve(match[0], self);
      if (!card) continue;
      if (match.index > last) parts.push({ text: text.slice(last, match.index) });
      parts.push({ text: match[0], card });
      last = match.index + match[0].length;
    }
    if (last < text.length) parts.push({ text: text.slice(last) });
    return parts;
  };

  const textOf = (card: LoreCardData) => card.longDescription || card.shortDescription;

  // Built on first use: it reads every description once.
  let mentions: Map<LoreCardData, Set<LoreCardData>> | null = null;
  const getMentions = () =>
    (mentions ??= new Map(
      cards.map((card) => [card, new Set(link(textOf(card), card).flatMap((p) => p.card ?? []))])
    ));

  const related: LoreIndex["related"] = (card) => {
    const all = getMentions();
    const scores = new Map<LoreCardData, number>();
    const add = (other: LoreCardData, points: number) => {
      if (other !== card) scores.set(other, (scores.get(other) ?? 0) + points);
    };
    for (const other of all.get(card) ?? []) add(other, 3);
    for (const [other, targets] of all) if (targets.has(card)) add(other, 2);
    // A shared game only breaks ties between cards that are already linked.
    for (const other of scores.keys()) if (other.appearsIn.some((g) => card.appearsIn.includes(g))) add(other, 1);
    return [...scores]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([other]) => other);
  };

  return { byId: new Map(cards.map((c) => [c.id, c])), link, related };
}
