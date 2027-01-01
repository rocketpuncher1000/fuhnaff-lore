// The rules of Whack-a-Plush, with no drawing in them: who pops up when, and
// what a whack is worth. The 3D scene and the scoreboard only read this.
import type { Rng } from "../random.ts";

export const HOLES = 9; // three rows of three, back row first
export const ROUND_SECONDS = 60;
export const RUSH_SECONDS = 10; // the end of the round, for double points

export type Kind = "freddy" | "bonnie" | "chica" | "foxy" | "springtrap" | "golden" | "bb";

type Plush = {
  name: string;
  file: string; // the character's entry in the archive
  tip: string;
  points: number;
  hits: number; // whacks it takes
  stay: number; // how long it's up, compared with the others
  weight: number; // how often it comes up
  from: number; // seconds into the round before it first shows
};

export const PLUSHIES: Record<Kind, Plush> = {
  freddy: { name: "Freddy", file: "character/freddy-fazbear", tip: "10 points", points: 10, hits: 1, stay: 1, weight: 20, from: 0 },
  bonnie: { name: "Bonnie", file: "character/bonnie-the-rabbit", tip: "10 points", points: 10, hits: 1, stay: 1, weight: 20, from: 0 },
  chica: { name: "Chica", file: "character/chica-the-chicken", tip: "10 points", points: 10, hits: 1, stay: 1, weight: 20, from: 0 },
  foxy: { name: "Foxy", file: "character/foxy-the-pirate", tip: "20, but quick", points: 20, hits: 1, stay: 0.62, weight: 14, from: 5 },
  springtrap: { name: "Springtrap", file: "character/spring-bonnie", tip: "40, takes two whacks", points: 40, hits: 2, stay: 1.35, weight: 9, from: 14 },
  golden: { name: "Golden Freddy", file: "character/golden-freddy", tip: "100, rare", points: 100, hits: 1, stay: 0.55, weight: 3, from: 10 },
  bb: { name: "Balloon Boy", file: "character/balloon-boy-bb", tip: "Don't! Costs 5 seconds", points: 0, hits: 1, stay: 1.15, weight: 13, from: 8 },
};
export const KINDS = Object.keys(PLUSHIES) as Kind[];
export const BB_PENALTY = 5;

export type Slot = {
  kind: Kind;
  state: "up" | "hit"; // "hit": squashed, on its way down
  hitsLeft: number;
  age: number; // seconds in this state
  stay: number; // seconds it stays up
};

export type Game = {
  slots: (Slot | null)[];
  elapsed: number; // seconds of play, for the difficulty
  timeLeft: number;
  nextSpawn: number; // seconds
  score: number;
  combo: number;
  bestCombo: number;
  swings: number;
  landed: number;
  whacked: Record<Kind, number>;
  over: boolean;
};

export type Whack =
  | { type: "hit"; kind: Kind; points: number }
  | { type: "crack"; kind: Kind } // landed, but it needs another
  | { type: "bb" }
  | { type: "miss" };

const HIT_SECONDS = 0.38;

export function newGame(): Game {
  return {
    slots: Array(HOLES).fill(null),
    elapsed: 0,
    timeLeft: ROUND_SECONDS,
    nextSpawn: 0.3,
    score: 0,
    combo: 0,
    bestCombo: 0,
    swings: 0,
    landed: 0,
    whacked: Object.fromEntries(KINDS.map((k) => [k, 0])) as Record<Kind, number>,
    over: false,
  };
}

// 5 in a row doubles the points, 12 triples them, 20 is the top.
export const multiplier = (combo: number) => (combo >= 20 ? 4 : combo >= 12 ? 3 : combo >= 5 ? 2 : 1);

export const isRush = (game: Game) => !game.over && game.timeLeft <= RUSH_SECONDS;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const progress = (game: Game) => Math.min(1, game.elapsed / ROUND_SECONDS);

function pickKind(game: Game, rng: Rng): Kind {
  const ready = KINDS.filter((k) => PLUSHIES[k].from <= game.elapsed);
  let roll = rng() * ready.reduce((sum, k) => sum + PLUSHIES[k].weight, 0);
  return ready.find((k) => (roll -= PLUSHIES[k].weight) < 0) ?? ready[0];
}

// Moves the round on by `dt` seconds.
export function step(game: Game, dt: number, rng: Rng = Math.random) {
  if (game.over) return;
  game.elapsed += dt;
  game.timeLeft = Math.max(0, game.timeLeft - dt);

  game.slots.forEach((slot, i) => {
    if (!slot) return;
    slot.age += dt;
    // Getting away doesn't break a combo; only a bad swing does.
    if (slot.age >= (slot.state === "up" ? slot.stay : HIT_SECONDS)) game.slots[i] = null;
  });

  if (game.timeLeft === 0) {
    game.over = true;
    return;
  }

  game.nextSpawn -= dt;
  if (game.nextSpawn > 0) return;
  const t = progress(game);
  game.nextSpawn = mix(0.85, 0.4, t) * mix(0.8, 1.2, rng());
  const empty = game.slots.flatMap((slot, i) => (slot ? [] : [i]));
  const up = HOLES - empty.length;
  if (up >= Math.round(mix(2, 5, t))) return;
  const kind = pickKind(game, rng);
  game.slots[empty[Math.floor(rng() * empty.length)]] = {
    kind,
    state: "up",
    hitsLeft: PLUSHIES[kind].hits,
    age: 0,
    stay: mix(1.65, 0.95, t) * PLUSHIES[kind].stay,
  };
}

export function whack(game: Game, hole: number): Whack {
  const slot = game.slots[hole];
  game.swings++;
  if (!slot) {
    game.combo = 0;
    return { type: "miss" };
  }
  // A second tap on one that's already flat is an accident, not a miss.
  if (slot.state === "hit") {
    game.swings--;
    return { type: "miss" };
  }
  const settle = () => {
    slot.state = "hit";
    slot.age = 0;
  };
  if (slot.kind === "bb") {
    settle();
    game.combo = 0;
    game.whacked.bb++;
    game.timeLeft = Math.max(0.01, game.timeLeft - BB_PENALTY);
    return { type: "bb" };
  }
  game.landed++;
  game.combo++;
  game.bestCombo = Math.max(game.bestCombo, game.combo);
  if (--slot.hitsLeft > 0) {
    slot.stay += 0.45; // time for the second one
    return { type: "crack", kind: slot.kind };
  }
  settle();
  const points = PLUSHIES[slot.kind].points * multiplier(game.combo) * (isRush(game) ? 2 : 1);
  game.score += points;
  game.whacked[slot.kind]++;
  return { type: "hit", kind: slot.kind, points };
}

const RANKS: [score: number, title: string][] = [
  [4500, "Fazbear legend"],
  [3000, "Arcade champion"],
  [1800, "Plush collector"],
  [800, "Night guard"],
  [0, "Day shift trainee"],
];
export const rankFor = (score: number) => RANKS.find(([min]) => score >= min)![1];
