import type { LoreCardData } from "@/types/lore";

// The set behind a cut-out picture, by the game it comes from. The colours are
// in index.css under ".backdrop-*".
const SETS: Record<string, string> = {
  "FNaF 1": "pizzeria",
  "FNaF 2": "party",
  "FNaF 3": "fright",
  "FNaF 4": "nightmare",
  "FNaF World": "world",
  "Sister Location": "circus",
  "Pizzeria Simulator": "party",
  "Ultimate Custom Night": "nightmare",
  "Help Wanted": "virtual",
  "AR: Special Delivery": "virtual",
  "Security Breach": "neon",
  "Security Breach - RUIN": "neon",
  "Help Wanted 2": "circus",
  "Secret of the Mimic": "workshop",
};

export function backdropFor(card: LoreCardData): string {
  const debut = card.category === "character" ? card.game : undefined;
  const set = SETS[debut ?? ""] ?? card.appearsIn.map((game) => SETS[game]).find(Boolean) ?? "pizzeria";
  return `backdrop-${set}`;
}
