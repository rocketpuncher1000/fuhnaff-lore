import assert from "node:assert/strict";
import { test } from "node:test";
import { entryToRow, rowToEntry } from "../lib/lore/normalize.mjs";
import { PICTURES, TRAILERS, withMedia } from "../lib/lore/media.mjs";
import { readSnapshot } from "../lib/lore/snapshot.mjs";

const snapshot = readSnapshot();
const ids = new Set(snapshot.map((e) => e.id));

test("every added picture and trailer belongs to an entry", () => {
  for (const id of [...Object.keys(PICTURES), ...Object.keys(TRAILERS)]) assert.ok(ids.has(id), id);
  for (const { id, channel, title } of Object.values(TRAILERS)) {
    assert.match(id, /^[\w-]{11}$/);
    assert.ok(channel && title);
  }
});

test("pictures come from the address Vercel's resizer accepts", () => {
  for (const url of Object.values(PICTURES)) {
    assert.match(url, /^https:\/\/static\.wikia\.nocookie\.net\/freddy-fazbears-pizza\/images\/.+\/revision\/latest\?cb=\d+$/);
  }
});

test("added media fills gaps and never replaces what an entry has", () => {
  const blank = { id: "character/minireena", image: "" };
  assert.equal(withMedia([blank])[0].image, PICTURES[blank.id]);
  assert.equal(blank.image, "");
  assert.equal(withMedia([{ ...blank, image: "from-the-wiki" }])[0].image, "from-the-wiki");

  const trailer = { id: "aaaaaaaaaaa", channel: "c", title: "t" };
  const edited = rowToEntry(entryToRow({ ...snapshot[0], id: "game/fnaf", trailer }));
  assert.deepEqual(withMedia([edited])[0].trailer, trailer);
  assert.ok(!("trailer" in withMedia([{ id: "character/minireena" }])[0]));
});
