import assert from "node:assert/strict";
import { test } from "node:test";
import { GAMES, cleanInitials, isValidScore } from "../lib/games.mjs";
import { readSnapshot } from "../lib/lore/snapshot.mjs";
import { BLACKOUT, NIGHTS, QUESTIONS, SHIFTS, blackOutName, cluesFor, dealNight, pointsFor } from "../src/games/nightShift/rules.ts";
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

test("only sensible scores and initials are accepted", () => {
  assert.equal(cleanInitials(" tyn "), "TYN");
  for (const bad of ["TY", "TYNE", "T N", "<b>", "fuk", null, 123]) assert.equal(cleanInitials(bad), null);
  assert.ok(isValidScore("night-shift", 500));
  for (const [game, score] of [["night-shift", 1e9], ["night-shift", 1.5], ["night-shift", 0], ["toString", 5], ["whack-a-plush", "9"]]) {
    assert.ok(!isValidScore(game, score));
  }
});
