import type { Clearance } from "@/lib/clearance";
import type { LoreIndex } from "@/lib/lore";
import type { LoreCardData } from "@/types/lore";

// The investigation corkboard: case files pinned up with the lore entries
// they involve, sticky-note leads and theories, and red string between
// anything that's connected.
//
// Strings between entries aren't hand-made: they come from the links the
// wiki text already has (one entry naming another). The cases below only
// choose which entries go on a board together and add the notes.

export type NoteKind = "lead" | "theory";

export type CaseNote = {
  id: string;
  kind: NoteKind; // lead: what the games, books or files show. theory: what fans make of it.
  text: string;
  links: string[]; // entry ids the note is about; each gets a string
  level: Clearance; // below this clearance the note is blacked out
};

export type CaseFile = {
  id: string;
  number: string;
  title: string;
  summary: string;
  level: Clearance; // below this the whole case stays sealed
  entries: string[]; // the first few are its key entries on the master board
  notes: CaseNote[];
};

export const CASES: CaseFile[] = [
  {
    id: "missing-children",
    number: "001",
    title: "The Missing Children Incident",
    summary: "Five children vanished at a Freddy Fazbear's Pizza. Soon after, the band started acting strangely.",
    level: 0,
    entries: [
      "character/freddy-fazbear",
      "character/golden-freddy",
      "character/the-puppet",
      "character/spring-bonnie",
      "character/bonnie-the-rabbit",
      "character/chica-the-chicken",
      "character/foxy-the-pirate",
      "character/william-afton",
      "game/five-nights-at-freddys",
      "game/five-nights-at-freddys-2",
    ],
    notes: [
      {
        id: "mc-guard",
        kind: "lead",
        text: "Phone Guy's take: at night they see the guard as a bare endoskeleton and try to stuff him into a suit.",
        links: ["character/freddy-fazbear", "game/five-nights-at-freddys"],
        level: 0,
      },
      {
        id: "mc-souls",
        kind: "theory",
        text: "The minigames hint that each missing child now lives inside one of the original four, plus Golden Freddy.",
        links: [
          "character/freddy-fazbear",
          "character/bonnie-the-rabbit",
          "character/chica-the-chicken",
          "character/foxy-the-pirate",
          "character/golden-freddy",
        ],
        level: 1,
      },
      {
        id: "mc-gifts",
        kind: "lead",
        text: 'In the "Give Gifts, Give Life" minigame, the Puppet puts the children\'s masks on.',
        links: ["character/the-puppet", "game/five-nights-at-freddys-2"],
        level: 1,
      },
      {
        id: "mc-killer",
        kind: "lead",
        text: "The killer lured the children away in a Spring Bonnie suit. His name was William Afton.",
        links: ["character/spring-bonnie", "character/william-afton"],
        level: 2,
      },
    ],
  },
  {
    id: "bite-87",
    number: "002",
    title: "The Bite of '87",
    summary: "Someone lost their frontal lobe at the 1987 pizzeria. Which animatronic was it?",
    level: 0,
    entries: [
      "character/mangle",
      "character/foxy-the-pirate",
      "character/toy-freddy",
      "game/five-nights-at-freddys-2",
      "character/toy-bonnie",
      "character/toy-chica",
      "character/balloon-boy-bb",
      "place/kids-cove",
      "place/the-office-fnaf2",
      "game/five-nights-at-freddys",
    ],
    notes: [
      {
        id: "b87-call",
        kind: "lead",
        text: 'Phone Guy brings up "the Bite of \'87" and marvels that the human body can live without the frontal lobe.',
        links: ["game/five-nights-at-freddys"],
        level: 0,
      },
      {
        id: "b87-who",
        kind: "theory",
        text: "Foxy or Mangle? Fans have argued for years over which one did the biting.",
        links: ["character/foxy-the-pirate", "character/mangle"],
        level: 0,
      },
      {
        id: "b87-mangle",
        kind: "lead",
        text: 'Kids took Mangle apart so often that the staff left it as a "take apart and put back together" attraction.',
        links: ["character/mangle", "place/kids-cove"],
        level: 0,
      },
      {
        id: "b87-toys",
        kind: "lead",
        text: "The toys were said to have facial recognition tied to a criminal database. They still went after the guard.",
        links: ["character/toy-freddy", "character/toy-bonnie", "character/toy-chica"],
        level: 0,
      },
    ],
  },
  {
    id: "fazbears-fright",
    number: "003",
    title: "Fazbear's Fright",
    summary: "Thirty years after the pizzeria closed, a horror attraction was built from whatever was left of it.",
    level: 0,
    entries: [
      "place/fazbears-fright-the-horror-attraction",
      "character/spring-bonnie",
      "character/phantom-freddy",
      "game/five-nights-at-freddys-3",
      "character/phantom-chica",
      "character/phantom-foxy",
      "character/phantom-balloon-boy",
      "character/phantom-mangle",
      "character/phantom-puppet",
      "place/the-office-fnaf3",
      "place/fredbears-family-diner",
      "character/william-afton",
    ],
    notes: [
      {
        id: "ff-phantoms",
        kind: "lead",
        text: "The phantoms can't hurt you on their own. They jump at you and knock out your systems.",
        links: ["character/phantom-freddy", "character/phantom-puppet", "place/the-office-fnaf3"],
        level: 0,
      },
      {
        id: "ff-tapes",
        kind: "lead",
        text: "Old training tapes from Fredbear's Family Diner warn that the springlock suits can snap shut on whoever is inside.",
        links: ["character/spring-bonnie", "place/fredbears-family-diner"],
        level: 1,
      },
      {
        id: "ff-inside",
        kind: "theory",
        text: "The man still inside the suit, the one who hid there and never came out: William Afton.",
        links: ["character/spring-bonnie", "character/william-afton"],
        level: 2,
      },
    ],
  },
  {
    id: "nightmares",
    number: "004",
    title: "The Nightmares",
    summary: "A child alone in a dark bedroom, holding off monsters with a flashlight and listening at the doors.",
    level: 0,
    entries: [
      "character/nightmare-fredbear",
      "place/bed",
      "character/fredbear",
      "game/five-nights-at-freddys-4",
      "character/nightmare-freddy",
      "character/nightmare-bonnie",
      "character/nightmare-chica",
      "character/nightmare-foxy",
      "character/nightmare",
      "character/plushtrap",
      "place/the-house",
      "place/fredbears-family-diner",
    ],
    notes: [
      {
        id: "nm-dream",
        kind: "theory",
        text: "Real machines, or a scared kid's bad dreams? The game never says outright.",
        links: ["character/nightmare-freddy", "game/five-nights-at-freddys-4", "place/bed"],
        level: 0,
      },
      {
        id: "nm-brother",
        kind: "lead",
        text: "Between nights, the minigames show the boy's older brother scaring him in a Foxy mask.",
        links: ["character/nightmare-foxy", "place/the-house"],
        level: 1,
      },
      {
        id: "nm-83",
        kind: "lead",
        text: "At a party at Fredbear's Family Diner, older kids push the boy toward Fredbear's mouth. It closes.",
        links: ["character/fredbear", "place/fredbears-family-diner"],
        level: 1,
      },
      {
        id: "nm-which-bite",
        kind: "theory",
        text: "Was this the bite people meant all along? Some think the Crying Child, not a guard, was the victim.",
        links: ["character/fredbear", "character/nightmare-fredbear"],
        level: 2,
      },
    ],
  },
  {
    id: "sister-location",
    number: "005",
    title: "Circus Baby's Entertainment and Rental",
    summary: "A rental company for party animatronics, with a night technician working underground.",
    level: 0,
    entries: [
      "character/circus-baby",
      "place/circus-babys-entertainment-and-rental",
      "character/ennard",
      "game/five-nights-at-freddys-sister-location",
      "character/ballora",
      "character/funtime-freddy",
      "character/funtime-foxy",
      "character/bon-bon",
      "character/handunit",
      "place/scooping-room",
      "place/primary-control-module",
      "place/ballora-gallery",
    ],
    notes: [
      {
        id: "sl-handunit",
        kind: "lead",
        text: "HandUnit runs the night shifts, and its autocorrect keeps getting your name wrong.",
        links: ["character/handunit"],
        level: 0,
      },
      {
        id: "sl-baby",
        kind: "lead",
        text: "Baby talks to the technician over the nights and steers where he goes.",
        links: ["character/circus-baby", "place/circus-babys-entertainment-and-rental"],
        level: 0,
      },
      {
        id: "sl-ennard",
        kind: "lead",
        text: "The Funtimes pool their parts into one body, Ennard, and use the scooper to get out.",
        links: [
          "character/ennard",
          "character/circus-baby",
          "character/ballora",
          "character/funtime-freddy",
          "place/scooping-room",
        ],
        level: 1,
      },
      {
        id: "sl-why",
        kind: "theory",
        text: "Why would party machines for children be built with hidden ways to lure and hold a child?",
        links: ["character/circus-baby", "character/funtime-freddy"],
        level: 1,
      },
      {
        id: "sl-elizabeth",
        kind: "lead",
        text: "Baby is haunted by Elizabeth Afton, the killer's own daughter.",
        links: ["character/circus-baby"],
        level: 2,
      },
    ],
  },
  {
    id: "final-salvage",
    number: "006",
    title: "The Final Salvage",
    summary: "A new pizzeria on a tight budget, and a back room where salvaged animatronics are let in one at a time.",
    level: 0,
    entries: [
      "character/lefty",
      "character/molten-freddy",
      "place/freddy-fazbears-pizza-place",
      "game/freddy-fazbears-pizzeria-simulator",
      "place/salvage-room",
      "character/rockstar-freddy",
      "character/the-puppet",
      "character/circus-baby",
      "character/william-afton",
    ],
    notes: [
      {
        id: "fs-budget",
        kind: "lead",
        text: "You run the pizzeria and choose which salvaged animatronics come inside. Each one is a risk.",
        links: ["game/freddy-fazbears-pizzeria-simulator", "place/salvage-room"],
        level: 0,
      },
      {
        id: "fs-lefte",
        kind: "lead",
        text: "L.E.F.T.E. stands for Lure, Encapsulate, Fuse, Transport and Extract. Lefty was built to catch something.",
        links: ["character/lefty", "character/rockstar-freddy"],
        level: 1,
      },
      {
        id: "fs-puppet",
        kind: "theory",
        text: "The usual theory: Lefty was made to hold the Puppet.",
        links: ["character/lefty", "character/the-puppet"],
        level: 1,
      },
      {
        id: "fs-molten",
        kind: "lead",
        text: "Molten Freddy is what's left of Ennard, with Funtime Freddy in control.",
        links: ["character/molten-freddy"],
        level: 1,
      },
      {
        id: "fs-trap",
        kind: "lead",
        text: "The whole pizzeria was a trap: one fire to end the hauntings, and William Afton with them.",
        links: [
          "place/freddy-fazbears-pizza-place",
          "character/william-afton",
          "character/molten-freddy",
          "character/lefty",
          "character/circus-baby",
        ],
        level: 2,
      },
    ],
  },
  {
    id: "pizzaplex",
    number: "007",
    title: "The Mega Pizzaplex",
    summary: "One boy, locked in after closing at Fazbear's biggest site, with only Glamrock Freddy on his side.",
    level: 0,
    entries: [
      "place/freddy-fazbears-mega-pizzaplex",
      "character/glamrock-freddy",
      "character/glitchtrap",
      "game/five-nights-at-freddys-security-breach",
      "character/glamrock-chica",
      "character/roxanne-wolf",
      "character/montgomery-gator",
      "character/daycare-attendant",
      "place/superstar-daycare",
      "character/burntrap",
      "place/freddy-fazbears-pizza-place",
      "game/five-nights-at-freddys-help-wanted",
    ],
    notes: [
      {
        id: "pp-freddy",
        kind: "lead",
        text: "Gregory hides inside Glamrock Freddy, and Freddy helps him get through the night.",
        links: ["character/glamrock-freddy", "place/freddy-fazbears-mega-pizzaplex"],
        level: 0,
      },
      {
        id: "pp-hunt",
        kind: "lead",
        text: "The other Glamrocks hunt Gregory around the Pizzaplex after closing.",
        links: ["character/glamrock-chica", "character/roxanne-wolf", "character/montgomery-gator"],
        level: 0,
      },
      {
        id: "pp-virus",
        kind: "lead",
        text: "Glitchtrap is a virus that got out of the Help Wanted VR game.",
        links: ["character/glitchtrap", "game/five-nights-at-freddys-help-wanted"],
        level: 1,
      },
      {
        id: "pp-ruins",
        kind: "lead",
        text: "Under the Pizzaplex lie the burned ruins of an older Freddy Fazbear's Pizza Place.",
        links: ["place/freddy-fazbears-mega-pizzaplex", "place/freddy-fazbears-pizza-place", "character/burntrap"],
        level: 1,
      },
      {
        id: "pp-same",
        kind: "theory",
        text: "Glitchtrap and Burntrap: the same man in different shells?",
        links: ["character/glitchtrap", "character/burntrap"],
        level: 2,
      },
    ],
  },
  {
    id: "costume-manor",
    number: "008",
    title: "Murray's Costume Manor",
    summary: "An old costume company bought by Fazbear Entertainment, full of its inventor's prototypes.",
    level: 0,
    entries: [
      "place/murrays-costume-manor",
      "character/the-mimic",
      "game/five-nights-at-freddys-secret-of-the-mimic",
      "character/proto-mimics",
      "place/workshop",
      "place/inventors-house",
      "game/five-nights-at-freddys-security-breach-ruin",
      "character/glitchtrap",
      "character/burntrap",
    ],
    notes: [
      {
        id: "cm-manor",
        kind: "lead",
        text: "The building is full of prototypes that were never meant to leave the workshop.",
        links: ["place/murrays-costume-manor", "character/proto-mimics", "place/workshop"],
        level: 0,
      },
      {
        id: "cm-ruin",
        kind: "lead",
        text: "Something called M2 turns up under the Pizzaplex in RUIN.",
        links: ["character/the-mimic", "game/five-nights-at-freddys-security-breach-ruin"],
        level: 1,
      },
      {
        id: "cm-origin",
        kind: "lead",
        text: "The Mimic began as a self-learning A.I., built to copy and replace its maker's dead son.",
        links: ["character/the-mimic", "place/inventors-house"],
        level: 2,
      },
      {
        id: "cm-afton",
        kind: "theory",
        text: "It copies whatever it sees. Some think the Mimic was behind Glitchtrap and Burntrap all along.",
        links: ["character/the-mimic", "character/glitchtrap", "character/burntrap"],
        level: 2,
      },
    ],
  },
];

// How many of a case's entries go on the master board.
const KEY_ENTRIES = 3;
// The most entries a game's board holds, so it stays readable.
const GAME_BOARD_SIZE = 24;

export type Thread = { value: string; label: string; group: "cases" | "games" };

export function threadsFor(games: string[]): Thread[] {
  return [
    { value: "all", label: "Every case", group: "cases" },
    ...CASES.map((c) => ({ value: `case:${c.id}`, label: `Case ${c.number}: ${c.title}`, group: "cases" as const })),
    ...games.map((g) => ({ value: `game:${g}`, label: g, group: "games" as const })),
  ];
}

export type Pin =
  | { kind: "entry"; id: string; card: LoreCardData }
  | { kind: "case"; id: string; file: CaseFile }
  | { kind: "note"; id: string; note: CaseNote; sealed: boolean };

export type BoardString = { from: string; to: string; kind: "mention" | "case" | "note" };

export type Board = {
  thread: string;
  caseFile?: CaseFile;
  sealed: boolean; // the whole case needs more clearance
  pins: Pin[];
  strings: BoardString[];
};

const textOf = (card: LoreCardData) => card.longDescription || card.shortDescription;

// Who names whom, across the whole archive. Read once: it parses every text.
export function mentionGraph(cards: LoreCardData[], index: LoreIndex): Map<string, Set<string>> {
  return new Map(
    cards.map((card) => [card.id, new Set(index.link(textOf(card), card).flatMap((p) => (p.card ? [p.card.id] : [])))]),
  );
}

function connectedness(graph: Map<string, Set<string>>): Map<string, number> {
  const degree = new Map<string, number>();
  for (const [from, targets] of graph) {
    for (const to of targets) {
      degree.set(from, (degree.get(from) ?? 0) + 1);
      degree.set(to, (degree.get(to) ?? 0) + 1);
    }
  }
  return degree;
}

export function buildBoard(
  thread: string,
  cards: LoreCardData[],
  graph: Map<string, Set<string>>,
  clearance: Clearance,
): Board {
  const byId = new Map(cards.map((c) => [c.id, c]));
  const entryPins = (ids: string[]): Pin[] =>
    [...new Set(ids)].flatMap((id) => {
      const card = byId.get(id);
      return card ? [{ kind: "entry" as const, id, card }] : [];
    });

  let pins: Pin[] = [];
  const strings: BoardString[] = [];
  let caseFile: CaseFile | undefined;
  let sealed = false;

  if (thread.startsWith("case:")) {
    caseFile = CASES.find((c) => c.id === thread.slice(5));
    if (caseFile) {
      sealed = caseFile.level > clearance;
      if (!sealed) {
        pins = entryPins(caseFile.entries);
        const onBoard = new Set(pins.map((p) => p.id));
        for (const note of caseFile.notes) {
          const noteSealed = note.level > clearance;
          const pinId = `note:${note.id}`;
          pins.push({ kind: "note", id: pinId, note, sealed: noteSealed });
          // A sealed note's strings would give away what it's about.
          if (noteSealed) continue;
          for (const to of note.links) if (onBoard.has(to)) strings.push({ from: pinId, to, kind: "note" });
        }
      }
    }
  } else if (thread.startsWith("game:")) {
    const game = thread.slice(5);
    const degree = connectedness(graph);
    const inGame = cards
      .filter((c) => c.appearsIn.includes(game))
      .sort((a, b) => (degree.get(b.id) ?? 0) - (degree.get(a.id) ?? 0) || a.name.localeCompare(b.name))
      .slice(0, GAME_BOARD_SIZE);
    pins = entryPins(inGame.map((c) => c.id));
  } else {
    // The master board: every case folder with its key entries.
    for (const file of CASES) {
      pins.push({ kind: "case", id: `case:${file.id}`, file });
      const keys = file.entries.filter((id) => byId.has(id)).slice(0, KEY_ENTRIES);
      pins.push(...entryPins(keys).filter((p) => !pins.some((q) => q.id === p.id)));
      for (const to of keys) strings.push({ from: `case:${file.id}`, to, kind: "case" });
    }
  }

  // Red string between entries wherever one's text names the other.
  const entries = pins.filter((p) => p.kind === "entry").map((p) => p.id);
  const seen = new Set<string>();
  for (const from of entries) {
    for (const to of entries) {
      if (from === to || !graph.get(from)?.has(to)) continue;
      const key = from < to ? `${from}|${to}` : `${to}|${from}`;
      if (seen.has(key)) continue;
      seen.add(key);
      strings.push({ from, to, kind: "mention" });
    }
  }

  return { thread, caseFile, sealed, pins, strings };
}

// ---- layout ----

export type Point = { x: number; y: number };

// Room each kind of pin takes on the board, in board units.
export const PIN_SIZE: Record<Pin["kind"], { w: number; h: number }> = {
  entry: { w: 150, h: 190 },
  case: { w: 190, h: 140 },
  note: { w: 180, h: 140 },
};

// A small, seeded random source, so the same board always untangles the
// same way.
function seeded(text: string) {
  let x = 0;
  for (const ch of text) x = (x * 31 + ch.charCodeAt(0)) >>> 0;
  return () => {
    x = (x * 1664525 + 1013904223) >>> 0;
    return x / 4294967296;
  };
}

// Spreads the pins out with a small force simulation: strings pull, pins
// push each other away, and overlapping pins are nudged apart. `tall` makes
// the board narrow and long, for a phone held upright.
export function layoutBoard(board: Board, tall = false): Record<string, Point> {
  const random = seeded(board.thread);
  const n = board.pins.length;
  const radius = 120 + n * 26;
  const pos = board.pins.map((pin, i) => {
    const angle = (i / Math.max(1, n)) * Math.PI * 2;
    return {
      id: pin.id,
      size: PIN_SIZE[pin.kind],
      x: Math.cos(angle) * radius * (tall ? 0.5 : 1) + (random() - 0.5) * 40,
      y: Math.sin(angle) * radius * (tall ? 1 : 0.7) + (random() - 0.5) * 40,
    };
  });
  const at = new Map(pos.map((p, i) => [p.id, i]));
  const links = board.strings.flatMap((s) => {
    const a = at.get(s.from);
    const b = at.get(s.to);
    return a === undefined || b === undefined ? [] : [[a, b] as const];
  });

  const ideal = 260;
  for (let step = 0; step < 360; step++) {
    const cool = 1 - step / 360;
    const dx = new Float64Array(n);
    const dy = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        let x = pos[i].x - pos[j].x;
        let y = pos[i].y - pos[j].y;
        if (x === 0 && y === 0) {
          x = random() - 0.5;
          y = random() - 0.5;
        }
        const d2 = Math.max(x * x + y * y, 100);
        const d = Math.sqrt(d2);
        const push = (ideal * ideal) / d2;
        dx[i] += (x / d) * push;
        dy[i] += (y / d) * push;
        dx[j] -= (x / d) * push;
        dy[j] -= (y / d) * push;
      }
    }
    for (const [a, b] of links) {
      const x = pos[b].x - pos[a].x;
      const y = pos[b].y - pos[a].y;
      const d = Math.max(1, Math.hypot(x, y));
      const pull = (d - ideal) / ideal;
      dx[a] += (x / d) * pull * 3;
      dy[a] += (y / d) * pull * 3;
      dx[b] -= (x / d) * pull * 3;
      dy[b] -= (y / d) * pull * 3;
    }
    for (let i = 0; i < n; i++) {
      // A gentle pull to the middle keeps loose pins from drifting off.
      dx[i] -= pos[i].x * (tall ? 0.014 : 0.004);
      dy[i] -= pos[i].y * (tall ? 0.003 : 0.006);
      const len = Math.hypot(dx[i], dy[i]);
      const max = 40 * cool + 2;
      const scale = len > max ? max / len : 1;
      pos[i].x += dx[i] * scale * 8;
      pos[i].y += dy[i] * scale * 8;
    }
  }

  // Overlap pass: pins are rectangles, not dots.
  for (let pass = 0; pass < 80; pass++) {
    let moved = false;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const a = pos[i];
        const b = pos[j];
        const ox = (a.size.w + b.size.w) / 2 + 24 - Math.abs(a.x - b.x);
        const oy = (a.size.h + b.size.h) / 2 + 24 - Math.abs(a.y - b.y);
        if (ox <= 0 || oy <= 0) continue;
        moved = true;
        if (ox < oy) {
          const s = a.x < b.x ? -1 : 1;
          a.x += (s * ox) / 2;
          b.x -= (s * ox) / 2;
        } else {
          const s = a.y < b.y ? -1 : 1;
          a.y += (s * oy) / 2;
          b.y -= (s * oy) / 2;
        }
      }
    }
    if (!moved) break;
  }

  return Object.fromEntries(pos.map((p) => [p.id, { x: Math.round(p.x), y: Math.round(p.y) }]));
}

// The box around every pin, for fitting the board to the screen.
export function boardBounds(board: Board, positions: Record<string, Point>) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const pin of board.pins) {
    const p = positions[pin.id];
    if (!p) continue;
    const { w, h } = PIN_SIZE[pin.kind];
    minX = Math.min(minX, p.x - w / 2);
    maxX = Math.max(maxX, p.x + w / 2);
    minY = Math.min(minY, p.y - 14);
    maxY = Math.max(maxY, p.y + h);
  }
  if (minX === Infinity) return { minX: -200, minY: -200, maxX: 200, maxY: 200 };
  return { minX, minY, maxX, maxY };
}
