// The rules of Run, Foxy, Run!, with no drawing in them. Distances are in
// metres; Foxy stays put and the hall moves past.
import type { Rng } from "../random.ts";

export const START_SPEED = 9; // metres a second
export const TOP_SPEED = 21;
export const STAND = 1.8; // Foxy's height
export const CROUCH = 0.85;
const HALF = 0.34; // half of Foxy's width, a bit forgiving
const GRAVITY = 40;
const JUMP = 13.6;
export const AIR_SECONDS = (2 * JUMP) / GRAVITY;

export type Kind = "scrap" | "boxes" | "chair" | "table";
// Foxy clears an obstacle above `top` or, for a table, below `gap`.
export type Obstacle = { id: number; kind: Kind; x: number; width: number; top: number; gap: number; size: number };

export type Game = {
  distance: number;
  speed: number;
  time: number;
  y: number; // feet above the floor
  rise: number; // metres a second, upwards
  ducking: boolean;
  wantsJump: number; // seconds a press is still remembered for
  obstacles: Obstacle[];
  nextAt: number; // metres
  count: number;
  jumps: number;
  over: boolean;
  hit: Kind | null;
};

export type Event = "jump" | "land" | "hundred" | "crash";

export function newGame(): Game {
  return {
    distance: 0,
    speed: START_SPEED,
    time: 0,
    y: 0,
    rise: 0,
    ducking: false,
    wantsJump: 0,
    obstacles: [],
    nextAt: 24,
    count: 0,
    jumps: 0,
    over: false,
    hit: null,
  };
}

export const metres = (game: Game) => Math.floor(game.distance);

function make(game: Game, rng: Rng): Obstacle {
  const roll = rng();
  // Jumps first; tables once the player has the hang of it.
  const kind: Kind = game.nextAt < 110 ? (roll < 0.5 ? "scrap" : "boxes") : roll < 0.24 ? "scrap" : roll < 0.5 ? "boxes" : roll < 0.7 ? "chair" : "table";
  const size = Math.floor(rng() * 3);
  const shape = {
    scrap: { width: 1 + size * 0.35, top: 0.75, gap: 0 },
    boxes: { width: 1.05, top: 0.55 + size * 0.36, gap: 0 },
    chair: { width: 0.75 + (size === 2 ? 0.85 : 0), top: 1.25, gap: 0 }, // sometimes two
    table: { width: 2.1, top: 9, gap: 1.12 },
  }[kind];
  return { id: game.count++, kind, x: game.nextAt, size, ...shape };
}

// Presses are remembered for a moment, so one just before landing still counts.
export function jump(game: Game) {
  game.wantsJump = 0.12;
}
export function duck(game: Game, on: boolean) {
  game.ducking = on;
}

const TICK = 1 / 120;

// Moves on by `dt` seconds, in small steps so a slow phone can't skip through
// an obstacle.
export function step(game: Game, dt: number, rng: Rng = Math.random): Event[] {
  const events: Event[] = [];
  for (let left = dt; left > 1e-6 && !game.over; left -= TICK) tick(game, Math.min(TICK, left), rng, events);
  return events;
}

function tick(game: Game, dt: number, rng: Rng, events: Event[]) {
  game.time += dt;
  game.speed = TOP_SPEED - (TOP_SPEED - START_SPEED) * Math.exp(-game.time / 75);
  const before = Math.floor(game.distance / 100);
  game.distance += game.speed * dt;
  if (Math.floor(game.distance / 100) > before) events.push("hundred");

  game.wantsJump = Math.max(0, game.wantsJump - dt);
  if (game.y === 0 && game.wantsJump > 0 && !game.ducking) {
    game.rise = JUMP;
    game.wantsJump = 0;
    game.jumps++;
    events.push("jump");
  }
  if (game.y > 0 || game.rise > 0) {
    // Ducking in the air comes down fast.
    game.rise -= GRAVITY * (game.ducking ? 2.6 : 1) * dt;
    game.y += game.rise * dt;
    if (game.y <= 0) {
      game.y = 0;
      game.rise = 0;
      events.push("land");
    }
  }

  // Room to land from one and get ready for the next, whatever the speed.
  while (game.nextAt < game.distance + 60) {
    const obstacle = make(game, rng);
    game.obstacles.push(obstacle);
    game.nextAt += obstacle.width + game.speed * (AIR_SECONDS + 0.42 + rng() * 0.75) + 1.5;
  }
  if (game.obstacles[0]?.x < game.distance - 12) game.obstacles.shift();

  const head = game.y + (game.ducking ? CROUCH : STAND);
  for (const o of game.obstacles) {
    if (Math.abs(o.x - game.distance) > o.width / 2 + HALF) continue;
    const clear = o.gap ? head < o.gap : game.y > o.top - 0.12;
    if (clear) continue;
    game.over = true;
    game.hit = o.kind;
    events.push("crash");
    return;
  }
}

const RANKS: [metres: number, title: string][] = [
  [2000, "Ghost ship legend"],
  [1200, "Captain of the Cove"],
  [700, "First mate"],
  [300, "Deckhand"],
  [0, "Landlubber"],
];
export const rankFor = (m: number) => RANKS.find(([min]) => m >= min)![1];
export const HIT_BY: Record<Kind, string> = {
  scrap: "Foxy tripped on scrap parts.",
  boxes: "Foxy ran into the pizza boxes.",
  chair: "Foxy fell over a chair.",
  table: "Foxy ran into a table. Duck under those.",
};
