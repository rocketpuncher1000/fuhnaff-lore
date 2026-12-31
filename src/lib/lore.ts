import type { LoreCardData } from "@/types/lore";

export async function fetchLore(): Promise<LoreCardData[]> {
  try {
    const res = await fetch("/api/lore");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { entries } = (await res.json()) as { entries: LoreCardData[] };
    if (!entries?.length) throw new Error("No entries");
    return entries;
  } catch (err) {
    // No API here (vite dev, GitHub Pages) or it's down. The saved copy is its
    // own chunk, so visitors only download it when it's needed.
    console.warn("Using the saved copy of the archive:", err);
    const snapshot = await import("../../lib/lore/snapshot.json");
    return snapshot.default as unknown as LoreCardData[];
  }
}

// The longer text shown on an opened card, fetched after the cards are up.
export async function addLongText(entries: LoreCardData[]): Promise<LoreCardData[]> {
  if (entries.some((e) => e.longDescription)) return entries; // the saved copy already has it
  const res = await fetch("/api/lore?part=long");
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const { long } = (await res.json()) as { long: Record<string, string> };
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

// Fandom's image server resizes on request. The originals are full-size
// renders, often megabytes each, for a 220px card.
export function resizedImage(url: string, width: number): string {
  return url.replace(/\/revision\/latest(?=\?|$)/, `/revision/latest/scale-to-width-down/${width}`);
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
