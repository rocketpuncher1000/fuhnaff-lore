import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { VERCEL_WIDTHS, vercelImage, warmPictures } from "../lib/lore/pictures.mjs";

const url = "https://static.wikia.nocookie.net/freddy-fazbears-pizza/images/a/ab/X.png/revision/latest?cb=1";

test("Vercel is only asked for widths it is set up to make", () => {
  const config = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  assert.deepEqual(VERCEL_WIDTHS, config.images.sizes);
  assert.match(vercelImage(url, 440), /scale-to-width-down%2F480%3Fcb%3D1&w=480&q=75$/);
  assert.match(vercelImage(url, 5000), /&w=1080&/);
});

test("warming counts each picture's copies and survives failures", async (t) => {
  let n = 0;
  t.mock.method(globalThis, "fetch", async () => {
    if (++n === 1) throw new Error("offline");
    return new Response("x", { headers: { "x-vercel-cache": n === 2 ? "HIT" : "MISS" } });
  });
  assert.deepEqual(await warmPictures("https://example.com", [url]), { ready: 1, made: 1, failed: 1, skipped: 0 });
  assert.equal((await warmPictures("https://example.com", [url], { timeLimitMs: -1 })).skipped, 3);
});
