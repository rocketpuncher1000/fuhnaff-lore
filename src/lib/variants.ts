import type { LoreCardData } from "@/types/lore";
import { IDENTITIES } from "./clearance";

// Groups the forms of one animatronic ("Bonnie the Rabbit", "Toy Bonnie",
// "Nightmare Bonnie", ...) so an infobox can switch between them.

// Order here is the order of the switch.
const PREFIXES: [prefix: string, label: string][] = [
  ["Toy ", "Toy"],
  ["Withered ", "Withered"],
  ["Shadow ", "Shadow"],
  ["Phantom ", "Phantom"],
  ["Nightmare ", "Nightmare"],
  ["Jack-O-", "Halloween"],
  ["Funtime ", "Funtime"],
  ["Rockstar ", "Rockstar"],
  ["Molten ", "Molten"],
  ["Adventure ", "Adventure"],
  ["Grimm ", "Grimm"],
  ["Glamrock ", "Glamrock"],
];

export type Variant = { card: LoreCardData; label: string };
export type IdentityLink = { card: LoreCardData; forms: LoreCardData[] };
export type VariantIndex = {
  variants: (card: LoreCardData) => Variant[];
  identity: (card: LoreCardData) => IdentityLink | undefined;
};

function parse(name: string) {
  let rest = name.replace(/^The /, "");
  let rank = -1;
  for (const [i, [prefix]] of PREFIXES.entries()) {
    if (rest.startsWith(prefix)) {
      rest = rest.slice(prefix.length);
      rank = i;
      break;
    }
  }
  const key = (rest.split(/\s/)[0] ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
  return { key, rank };
}

export function buildVariants(cards: LoreCardData[]): VariantIndex {
  const groups = new Map<string, { card: LoreCardData; rank: number }[]>();
  for (const card of cards) {
    if (card.category !== "character") continue;
    const { key, rank } = parse(card.name);
    if (!key) continue;
    groups.set(key, [...(groups.get(key) ?? []), { card, rank }]);
  }

  const byCard = new Map<LoreCardData, Variant[]>();
  for (const members of groups.values()) {
    // A group needs a base form and at least one prefixed form.
    if (members.length < 2 || !members.some((m) => m.rank >= 0) || !members.some((m) => m.rank < 0)) continue;
    const sorted = [...members].sort((a, b) => a.rank - b.rank);
    const variants = sorted.map(({ card, rank }) => ({
      card,
      label: rank < 0 ? (sorted.filter((m) => m.rank < 0).length > 1 ? card.name : "Stage") : PREFIXES[rank][1],
    }));
    for (const { card } of variants) byCard.set(card, variants);
  }

  const byId = new Map(cards.map((c) => [c.id, c]));
  const identities = new Map<LoreCardData, IdentityLink>();
  for (const { id, forms } of IDENTITIES) {
    const person = byId.get(id);
    if (!person) continue;
    const link = { card: person, forms: forms.flatMap((f) => byId.get(f) ?? []) };
    for (const card of [person, ...link.forms]) identities.set(card, link);
  }

  return {
    variants: (card) => byCard.get(card) ?? [],
    identity: (card) => identities.get(card),
  };
}
