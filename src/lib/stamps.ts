import type { StampKind } from "@/components/Stamp";
import type { LoreCardData, Rating } from "@/types/lore";
import { CLASSIFIED_IDS } from "./clearance";

// Which rubber stamp a file gets, if any. Kept sparse on purpose: a stamp on
// every folder stops meaning anything.
export function stampFor(card: LoreCardData, rating?: Rating): StampKind | undefined {
  if (CLASSIFIED_IDS.has(card.id)) return "CONFIDENTIAL";
  const text = `${card.name} ${card.shortDescription}`;
  if (card.category === "character" && /^(Withered|Molten|Scrap|Burn|Ruined)|scrapped|salvaged|remains of/i.test(text))
    return "SALVAGED";
  if (/decommissioned|demolished|abandoned|burned down|shut down|closed down|dismantled/i.test(text))
    return "DECOMMISSIONED";
  if (rating && rating.votes >= 3 && rating.average >= 4) return "HAZARD";
  return undefined;
}

// A stable file number and a slight, stable tilt for each folder.
export function fileNumber(id: string): string {
  let hash = 0;
  for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return String(hash % 10000).padStart(4, "0");
}
export function tilt(id: string, max = 1.6): number {
  const n = Number(fileNumber(id));
  return ((n % 100) / 100 - 0.5) * 2 * max;
}
