import assert from "node:assert/strict";
import { test } from "node:test";
import { GAMES, isValidScore } from "../lib/games.mjs";
import { readSnapshot } from "../lib/lore/snapshot.mjs";
import { BLACKOUT, NIGHTS, QUESTIONS, SHIFTS, blackOutName, cluesFor, dealNight, pointsFor } from "../src/games/nightShift/rules.ts";
import { ALL_SCENES, CAUGHT_BY, EYES_SHUT, LIGHTS_OUT, MUSIC_BOX, SCENES } from "../src/games/nightShift/scenes.ts";
import * as run from "../src/games/run/engine.ts";
import * as tower from "../src/games/tower/engine.ts";
import { HOLES, PLUSHIES, multiplier, newGame, step, whack } from "../src/games/whack/engine.ts";

const entries = readSnapshot();
const byId = new Map(entries.map((e) => [e.id, e]));
const characters = entries.filter((e) => e.category === "character" && e.image);

// Repeatable "random" numbers.
function seeded(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

const put = (game, hole, kind) => {
  game.slots[hole] = { kind, state: "up", hitsLeft: PLUSHIES[kind].hits, age: 0, stay: 1 };
};

test("every plushie and night stalker links to a file in the archive", () => {
  for (const { file } of Object.values(PLUSHIES)) assert.ok(byId.has(file), file);
  for (const { stalker } of SHIFTS) assert.ok(byId.get(stalker)?.image, stalker);
});

test("whacks score, build a combo, and a bad swing breaks it", () => {
  const game = newGame();
  for (let i = 0; i < 4; i++) {
    put(game, i, "freddy");
    assert.deepEqual(whack(game, i), { type: "hit", kind: "freddy", points: 10 });
  }
  put(game, 4, "bonnie");
  assert.equal(whack(game, 4).points, 20); // fifth in a row
  assert.equal(game.score, 60);
  whack(game, 4); // already flat: not a miss
  assert.equal(game.combo, 5);
  assert.equal(whack(game, 8).type, "miss");
  assert.equal(game.combo, 0);
});

test("Springtrap takes two whacks and Balloon Boy costs time", () => {
  const game = newGame();
  put(game, 0, "springtrap");
  assert.equal(whack(game, 0).type, "crack");
  assert.equal(game.score, 0);
  assert.equal(whack(game, 0).points, 40);
  put(game, 1, "bb");
  assert.equal(whack(game, 1).type, "bb");
  assert.equal(game.timeLeft, 55);
  assert.equal(game.combo, 0);
});

test("a perfect round ends on time and stays under the score cap", () => {
  for (let seed = 1; seed <= 20; seed++) {
    const rng = seeded(seed);
    const game = newGame();
    let steps = 0;
    while (!game.over) {
      step(game, 1 / 30, rng);
      assert.ok(game.slots.length === HOLES && ++steps < 2000);
      game.slots.forEach((s, i) => s?.state === "up" && s.kind !== "bb" && whack(game, i));
    }
    assert.ok(game.score > 1000 && game.score < GAMES["whack-a-plush"].maxScore, `score ${game.score}`);
  }
  assert.deepEqual([0, 5, 12, 20, 99].map(multiplier), [1, 2, 3, 4, 4]);
});

test("every night deals fair questions", () => {
  for (let night = 1; night <= NIGHTS; night++) {
    for (let seed = 1; seed <= 20; seed++) {
      const questions = dealNight(characters, night, 0, seeded(seed * night));
      assert.equal(questions.length, QUESTIONS);
      for (const q of questions) {
        assert.equal(new Set(q.options.map((o) => o.label)).size, 4, `${q.type} ${q.about.id}`);
        assert.ok(q.options.some((o) => o.id === q.answer));
        if (q.type === "file") assert.ok(q.clues.length > 0);
      }
    }
  }
});

test("clues never give the name away", () => {
  for (const card of characters) {
    const word = card.name.split(/[ (]/).find((w) => w.length > 3 && w !== "Freddy" && w !== "Fazbear");
    for (const clue of cluesFor(card, 2)) {
      if (word) assert.doesNotMatch(clue, new RegExp(`\\b${word}\\b`), card.name);
    }
  }
  assert.equal(
    blackOutName("Freddy Fazbear is the star of Freddy Fazbear's Pizza.", "Freddy Fazbear"),
    `${BLACKOUT} is the star of Freddy Fazbear's Pizza.`,
  );
});

test("a perfect night stays under the score cap", () => {
  let total = 300;
  for (let i = 0; i < QUESTIONS; i++) total += pointsFor({ night: NIGHTS, boosts: 0, lured: false, seconds: 0, streak: i });
  assert.ok(total < GAMES["night-shift"].maxScore, `total ${total}`);
});

test("only sensible scores are accepted", () => {
  assert.ok(isValidScore("night-shift", 500));
  for (const [game, score] of [["night-shift", 1e9], ["night-shift", 1.5], ["night-shift", 0], ["toString", 5], ["whack-a-plush", "9"]]) {
    assert.ok(!isValidScore(game, score));
  }
});

test("pizza boxes: lined up keeps the width, off-centre gets cut, a miss ends it", () => {
  const game = tower.newGame();
  const dropAt = (off) => {
    const top = game.tower.at(-1);
    const { axis } = game.box;
    game.box[axis] = game.box[axis === "x" ? "printX" : "printZ"] = top[axis] + off;
    assert.ok(tower.drop(game));
    assert.ok(!tower.drop(game), "a falling box can't be dropped again");
    for (let i = 0; i < 200; i++) {
      const landing = tower.step(game, 1 / 60);
      if (landing) return landing;
    }
    assert.fail("never landed");
  };
  assert.equal(dropAt(0.1).type, "perfect");
  assert.equal(game.tower.at(-1).d, tower.FULL);

  const cut = dropAt(1); // slides along z
  const top = game.tower.at(-1);
  assert.equal(cut.type, "cut");
  assert.ok(Math.abs(top.d + cut.piece.d - tower.FULL) < 1e-9);
  assert.ok(Math.abs(top.z + top.d / 2 - (cut.piece.z - cut.piece.d / 2)) < 1e-9, "the piece starts where the box ends");
  assert.equal(game.box.d, top.d, "the next box is as narrow");

  for (let i = 1; i <= tower.REGROW_EVERY; i++) assert.equal(dropAt(0).grew, i === tower.REGROW_EVERY);
  assert.ok(game.tower.at(-1).d > top.d);
  assert.equal(dropAt(3.2).type, "miss");
  assert.ok(game.over);
});

// A player who reacts at the right moment, to prove the course can be run.
function runBot(seed, limit) {
  const rng = seeded(seed);
  const game = run.newGame();
  while (!game.over && game.distance < limit) {
    const next = game.obstacles.find((o) => o.x + o.width / 2 > game.distance - 0.4);
    const away = next ? next.x - next.width / 2 - game.distance : Infinity;
    if (next?.gap) run.duck(game, away < 1 + game.speed * 0.06);
    else {
      run.duck(game, false);
      if (next && game.y === 0) {
        // Be at the top of the jump over the middle of it.
        const middle = (next.x - game.distance) / game.speed;
        if (middle <= run.AIR_SECONDS / 2) run.jump(game);
      }
    }
    run.step(game, 1 / 60, rng);
  }
  return game;
}

test("Foxy's course can always be cleared, and gets faster", () => {
  for (let seed = 1; seed <= 25; seed++) {
    const game = runBot(seed, 4000);
    assert.ok(!game.over, `seed ${seed}: hit ${game.hit} at ${run.metres(game)} m`);
    assert.ok(game.speed > run.TOP_SPEED - 1.5);
  }
});

test("standing still or only jumping ends Foxy's run", () => {
  const idle = run.newGame();
  for (let i = 0; i < 60 * 20; i++) run.step(idle, 1 / 60, seeded(3));
  assert.ok(idle.over && run.metres(idle) < 30);
  for (let seed = 1; seed <= 5; seed++) {
    const rng = seeded(seed);
    const game = run.newGame();
    for (let i = 0; i < 60 * 200 && !game.over; i++) {
      run.jump(game);
      run.step(game, 1 / 60, rng);
    }
    assert.ok(game.over);
  }
});

test("every night has a jumpscare, every scene gets used, and lights flash slowly enough", () => {
  assert.equal(CAUGHT_BY.length, NIGHTS);
  assert.deepEqual(new Set([...CAUGHT_BY, "lights-out"]), new Set(ALL_SCENES));
  for (const { hit, seconds, swallow = hit } of Object.values(SCENES)) assert.ok(hit <= swallow && swallow < seconds);
  // No more than three flashes in any one second.
  for (const [at] of MUSIC_BOX) assert.ok(MUSIC_BOX.filter(([other]) => other >= at && other < at + 1).length <= 3);
  assert.ok(MUSIC_BOX.at(-1)[0] < LIGHTS_OUT && LIGHTS_OUT < EYES_SHUT && EYES_SHUT < SCENES["lights-out"].hit);
});
