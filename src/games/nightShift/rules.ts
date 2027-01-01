// The rules of the Night Shift quiz and the questions it asks. No drawing here.
import type { LoreCardData } from "@/types/lore";
import { hasSecrets, paragraphLevel, type Clearance } from "../../lib/clearance.ts";
import { shuffle, type Rng } from "../random.ts";

export const NIGHTS = 5;
export const QUESTIONS = 12; // two an hour, midnight to 6 AM
export const MAX_BOOSTS = 2;
export const BOOST_COST = 4; // % power
export const LURE_COST = 9;
export const ROOMS = ["Show stage", "Dining area", "West hall", "Your office"];
export const PUSH_BACK = 3; // right answers in a row that send it back a room

// Who comes for you, and how fast the power goes (% a second).
export const SHIFTS: { stalker: string; name: string; drain: number }[] = [
  { stalker: "character/bonnie-the-rabbit", name: "Bonnie", drain: 0.7 },
  { stalker: "character/chica-the-chicken", name: "Chica", drain: 0.9 },
  { stalker: "character/foxy-the-pirate", name: "Foxy", drain: 1.1 },
  { stalker: "character/freddy-fazbear", name: "Freddy", drain: 1.3 },
  { stalker: "character/golden-freddy", name: "Golden Freddy", drain: 1.5 },
];

// What the browser remembers. `best` is per survived night; `top` is the best
// shift of all, survived or not.
export type Progress = { unlocked: number; best: Record<number, number>; top?: number };
export const bestShift = (p: Progress | null) => Math.max(0, p?.top ?? 0, ...Object.values(p?.best ?? {}));

export type Option = { id: string; label: string };
export type Question = {
  type: "camera" | "closeup" | "file" | "debut";
  about: LoreCardData;
  options: Option[];
  answer: string; // option id
  clues: string[]; // for "file": one more shows with each boost
  focus: [x: number, y: number]; // for "closeup": where the camera points, in %
};

export const clockAt = (index: number) => {
  const hour = Math.floor(index / 2) || 12;
  return `${hour}:${index % 2 ? "30" : "00"}`;
};

// Quicker is better: 50 extra at once, none after ten seconds.
export function pointsFor(opts: { night: number; boosts: number; lured: boolean; seconds: number; streak: number }) {
  const base = 100 - 25 * opts.boosts - (opts.lured ? 25 : 0) + Math.round(Math.max(0, 50 - opts.seconds * 5));
  return Math.round(base * (1 + 0.25 * Math.min(opts.streak, 4)) * (1 + 0.25 * (opts.night - 1)));
}

// ---- clues from a file, with its name blacked out ----

export const BLACKOUT = "█████";

// Titles that stay readable even in Freddy's own file.
const KEEP = /(Five Nights at Freddy['’]s(?: \d)?|Freddy Fazbear['’]s(?: [A-Z]\w+)*|Fazbear Entertainment)/;
const ALIAS = /\b((?:known|referred to)(?: in[- ]game)?(?: simply)? as |or simply )((?:the )?[A-Z]\S*(?: [A-Z]\S*)*)/g;
const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function blackOutName(text: string, name: string): string {
  const words = name.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1 && !/^(the|of|and|in)$/i.test(w));
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])(?:${words.map(escapeRegExp).join("|")})(?:s|['’]s)?(?![\\p{L}\\p{N}])`, "giu");
  return text
    .replace(ALIAS, (_, lead: string) => `${lead}${BLACKOUT}`)
    .split(KEEP)
    .map((part, i) => (i % 2 ? part : part.replace(pattern, BLACKOUT)))
    .join("")
    .replace(new RegExp(`${BLACKOUT}(?:[ -]+(?:the )?${BLACKOUT})+`, "g"), BLACKOUT);
}

// Only what the reader's clearance already lets them see.
export function cluesFor(card: LoreCardData, clearance: Clearance): string[] {
  return (card.longDescription || card.shortDescription)
    .split("\n\n")
    .filter((text, i) => paragraphLevel(card, text, i) <= clearance)
    .flatMap((text) => text.split(/(?<=[a-z0-9)"”][.!?])\s+(?=[A-Z])/))
    .filter((s) => s.length >= 45 && s.length <= 320 && (clearance >= 2 || !hasSecrets(s)))
    .slice(0, MAX_BOOSTS + 1)
    .map((s) => blackOutName(s, card.name));
}

// How much two clues say the same thing, 0 to 1. "One of the four original
// animatronics" fits both Bonnie and Chica, so they can't be offered together.
function overlap(a: string[], b: string[]): number {
  const words = (clues: string[]) => new Set(clues.join(" ").toLowerCase().match(/\p{L}{4,}/gu));
  const [x, y] = [words(a), words(b)];
  const shared = [...x].filter((w) => y.has(w)).length;
  return shared / (Math.min(x.size, y.size) || 1);
}

// ---- dealing a night ----

const TYPES_BY_NIGHT: Question["type"][][] = [
  ["camera", "file", "camera"],
  ["camera", "file", "closeup"],
  ["camera", "file", "closeup", "debut"],
  ["camera", "file", "closeup", "debut"],
  ["file", "closeup", "camera", "debut", "closeup"],
];

export function dealNight(characters: LoreCardData[], night: number, clearance: Clearance, rng: Rng = Math.random): Question[] {
  const games = [...new Set(characters.flatMap((c) => (c.category === "character" && c.game) || []))];
  const clues = new Map(characters.map((c) => [c.id, cluesFor(c, clearance)]));
  const types = TYPES_BY_NIGHT[night - 1];
  const option = (c: LoreCardData): Option => ({ id: c.id, label: c.name });

  return shuffle(characters, rng)
    .slice(0, QUESTIONS)
    .map((about, i): Question => {
      const own = clues.get(about.id)!;
      let type = types[i % types.length];
      if (type === "file" && own.length === 0) type = "camera";
      if (type === "debut" && !(about.category === "character" && about.game)) type = "camera";
      const common = { type, about, clues: own, focus: [35 + rng() * 30, 15 + rng() * 25] as [number, number] };

      if (type === "debut" && about.category === "character") {
        const others = shuffle(games.filter((g) => g !== about.game), rng).slice(0, 3);
        return { ...common, answer: about.game, options: shuffle([about.game, ...others], rng).map((g) => ({ id: g, label: g })) };
      }

      // Wrong answers from the same games are harder to rule out.
      const others = shuffle(characters.filter((c) => c !== about && c.name !== about.name), rng);
      const sameGame = others.filter((c) => c.appearsIn.some((g) => about.appearsIn.includes(g)));
      let decoys = [...new Set([...sameGame, ...others])];
      if (type === "file") decoys = decoys.filter((c) => overlap(own, clues.get(c.id)!) < 0.5);
      return { ...common, answer: about.id, options: shuffle([about, ...decoys.slice(0, 3)], rng).map(option) };
    });
}
