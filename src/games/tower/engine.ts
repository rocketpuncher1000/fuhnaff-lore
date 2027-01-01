// The rules of Pizza Box Tower, with no drawing in them.

export const FULL = 3; // width of a whole box
export const BOX_HEIGHT = 0.55;
export const HANG = 2.4; // how far above the tower a box slides
const REACH = 4; // how far it slides to each side
const PERFECT = 0.13; // this close counts as lined up
const SLIVER = 0.06; // less than this left isn't a box any more
const GRAVITY = 42;
export const REGROW_EVERY = 4; // perfect drops in a row that win some width back

// A box, or a piece of one. printX/printZ is where its lid picture is centred,
// so a cut goes through the picture too.
export type Box = { x: number; z: number; w: number; d: number; printX: number; printZ: number };
export type Falling = Box & { axis: "x" | "z"; dir: 1 | -1; drop: number; speed: number; falling: boolean };

export type Game = {
  tower: Box[]; // the first one is the base and doesn't count
  box: Falling;
  score: number;
  perfects: number; // in a row
  bestPerfects: number;
  over: boolean;
};

export type Landing =
  | { type: "perfect"; points: number; grew: boolean }
  | { type: "cut"; points: number; piece: Box; axis: "x" | "z"; side: 1 | -1 }
  | { type: "miss" };

export const boxesIn = (game: Game) => game.tower.length - 1;

function nextBox(top: Box, count: number): Falling {
  const axis = count % 2 ? "z" : "x";
  const dir = count % 4 < 2 ? 1 : -1;
  return {
    ...top,
    printX: top.x,
    printZ: top.z,
    [axis]: top[axis] - dir * REACH,
    [axis === "x" ? "printX" : "printZ"]: top[axis] - dir * REACH,
    axis,
    dir,
    drop: HANG,
    speed: 0,
    falling: false,
  };
}

export function newGame(): Game {
  const base: Box = { x: 0, z: 0, w: FULL, d: FULL, printX: 0, printZ: 0 };
  return { tower: [base], box: nextBox(base, 0), score: 0, perfects: 0, bestPerfects: 0, over: false };
}

export const slideSpeed = (count: number) => Math.min(10.5, 4.2 + count * 0.13);

// Lets go of the sliding box.
export function drop(game: Game): boolean {
  if (game.over || game.box.falling) return false;
  game.box.falling = true;
  return true;
}

// Moves on by `dt` seconds. Returns how a box landed, on the step it does.
export function step(game: Game, dt: number): Landing | null {
  const { box } = game;
  if (game.over) return null;
  const top = game.tower[game.tower.length - 1];
  if (!box.falling) {
    const print = box.axis === "x" ? "printX" : "printZ";
    let at = box[box.axis] + box.dir * slideSpeed(boxesIn(game)) * dt;
    const away = at - top[box.axis];
    if (Math.abs(away) > REACH) {
      box.dir = away > 0 ? -1 : 1;
      at = top[box.axis] + Math.sign(away) * REACH;
    }
    box[box.axis] = box[print] = at;
    return null;
  }
  box.speed += GRAVITY * dt;
  box.drop -= box.speed * dt;
  if (box.drop > 0) return null;
  box.drop = 0;
  return land(game, top);
}

function land(game: Game, top: Box): Landing {
  const { box } = game;
  const { axis } = box;
  const size = axis === "x" ? "w" : "d";
  const off = box[axis] - top[axis];
  const left = top[size] - Math.abs(off);
  if (left < SLIVER) {
    game.over = true;
    return { type: "miss" };
  }

  const placed: Box = { x: box.x, z: box.z, w: box.w, d: box.d, printX: box.printX, printZ: box.printZ };
  let landing: Landing;
  if (Math.abs(off) <= PERFECT) {
    game.perfects++;
    game.bestPerfects = Math.max(game.bestPerfects, game.perfects);
    Object.assign(placed, { x: top.x, z: top.z, printX: top.x, printZ: top.z });
    const grew = game.perfects % REGROW_EVERY === 0 && (placed.w < FULL || placed.d < FULL);
    if (grew) {
      placed.w = Math.min(FULL, placed.w + 0.3);
      placed.d = Math.min(FULL, placed.d + 0.3);
    }
    landing = { type: "perfect", points: 10 + 5 * Math.min(game.perfects, 8), grew };
  } else {
    game.perfects = 0;
    const side = off > 0 ? 1 : -1;
    const piece: Box = { ...placed, [size]: Math.abs(off), [axis]: top[axis] + side * (top[size] / 2 + Math.abs(off) / 2) };
    placed[size] = left;
    placed[axis] = top[axis] + off / 2;
    landing = { type: "cut", points: 10, piece, axis, side };
  }
  game.score += landing.points;
  game.tower.push(placed);
  game.box = nextBox(placed, boxesIn(game));
  return landing;
}

const RANKS: [boxes: number, title: string][] = [
  [60, "Tower of pizza"],
  [40, "Head chef"],
  [25, "Delivery pro"],
  [12, "Kitchen hand"],
  [0, "First day at work"],
];
export const rankFor = (boxes: number) => RANKS.find(([min]) => boxes >= min)![1];
