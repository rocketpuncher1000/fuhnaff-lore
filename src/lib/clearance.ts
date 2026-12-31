import type { LoreCardData } from "@/types/lore";

// The "clearance level" spoiler filter. Everything a reader can't see yet at
// their level is cut out of the page (not just hidden with CSS), so it can't
// be read by selecting it or by a screen reader either.

export type Clearance = 0 | 1 | 2;

export const CLEARANCE_LEVELS: { level: Clearance; title: string; blurb: string }[] = [
  { level: 0, title: "Night Guard", blurb: "Basic mechanics and surface lore" },
  { level: 1, title: "Technician", blurb: "Secret endings, minigames and easter eggs" },
  { level: 2, title: "Archivist", blurb: "Full timeline, books and deep lore" },
];

export const clearanceTitle = (level: Clearance) => CLEARANCE_LEVELS[level].title;

// Names that give away who is really inside a suit, or who is behind it all.
// Below Archivist they are blacked out wherever they appear. Matching is
// case-sensitive, so "Secret of the Mimic" (lower-case "the") stays readable.
export const SECRET_TERMS = [
  "William Afton",
  "Michael Afton",
  "Elizabeth Afton",
  "Evan Afton",
  "Crying Child",
  "Henry Emily",
  "Charlotte Emily",
  "Charlie Emily",
  "Edwin Murray",
  "The Mimic",
];

// Words that mark a paragraph as deep lore (books, the timeline, the Afton
// family). Such paragraphs need Archivist clearance.
const DEEP_LORE = [
  ...SECRET_TERMS,
  "Fazbear Frights",
  "Tales from the Pizzaplex",
  "Silver Eyes",
  "Twisted Ones",
  "Fourth Closet",
  "Remnant",
  "Agony",
  "timeline",
];

// Whole files about a hidden identity. Below Archivist their name, picture
// and summary are classified.
export const CLASSIFIED_IDS = new Set(["character/william-afton", "character/the-mimic"]);

// Suits and forms one hidden person is known to have worn. The infobox shows
// these as an extra "identity" state, locked until Archivist.
export const IDENTITIES: { id: string; forms: string[] }[] = [
  {
    id: "character/william-afton",
    forms: ["character/spring-bonnie", "character/burntrap", "character/glitchtrap"],
  },
];

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const secretPattern = new RegExp(`\\b(?:${SECRET_TERMS.map(escapeRegExp).join("|")})\\b`, "g");
const deepPattern = new RegExp(`\\b(?:${DEEP_LORE.map(escapeRegExp).join("|")})\\b`);

export const isClassified = (card: LoreCardData, clearance: Clearance) =>
  clearance < 2 && CLASSIFIED_IDS.has(card.id);

// The level a paragraph needs. The opening paragraph is surface lore; the
// rest is Technician material, or Archivist for books and deep lore.
export function paragraphLevel(card: LoreCardData, text: string, index: number): Clearance {
  if (index === 0) return 0;
  if (card.category === "book" || deepPattern.test(text)) return 2;
  return 1;
}

export type TermPart = { text: string; secret?: boolean };

// Splits text into readable parts and secret names to black out.
export function splitSecrets(text: string, clearance: Clearance): TermPart[] {
  if (clearance >= 2) return [{ text }];
  const parts: TermPart[] = [];
  let last = 0;
  for (const match of text.matchAll(secretPattern)) {
    if (match.index > last) parts.push({ text: text.slice(last, match.index) });
    parts.push({ text: match[0], secret: true });
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}

export const hasSecrets = (text: string) => new RegExp(secretPattern.source).test(text);

// How many paragraphs of a file sit above the reader's clearance.
export function redactedCount(card: LoreCardData, clearance: Clearance): number {
  const paragraphs = (card.longDescription || card.shortDescription).split("\n\n");
  return paragraphs.filter((text, i) => paragraphLevel(card, text, i) > clearance).length;
}

// The first sentence of a summary, for tooltips.
export function firstSentence(text: string): string {
  const match = text.match(/^.+?[.!?](?=\s+[A-Z"“]|$)/);
  return match ? match[0] : text;
}
