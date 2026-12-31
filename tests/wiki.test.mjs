import assert from "node:assert/strict";
import { test } from "node:test";
import { fetchLoreData } from "../lib/lore/wiki.mjs";

// A stand-in for the wiki: one category, two pages, categories split over two
// responses, one page that is refused once and one that always fails.
test("a sync batches lookups, retries when rate limited and survives a bad page", async (t) => {
  const calls = [];
  let refused = false;
  const reply = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers });
  t.mock.method(console, "warn", () => {});
  t.mock.method(globalThis, "fetch", async (url) => {
    const q = Object.fromEntries(new URL(url).searchParams);
    calls.push(q);
    if (q.list) return reply({ query: { categorymembers: [{ title: "Foxy" }, { title: "Broken" }] } });
    if (q.prop === "categories|pageimages") {
      return q.clcontinue
        ? reply({ query: { pages: { 1: { title: "Foxy", categories: [{ title: "Category:FNaF2: Bots" }] } } } })
        : reply({
            continue: { clcontinue: "x" },
            query: {
              pages: {
                1: { title: "Foxy", categories: [{ title: "Category:FNaF1: Bots" }], original: { source: "foxy.png" } },
                2: { title: "Broken" },
              },
            },
          });
    }
    if (q.page === "Broken") return reply({}, 500);
    if (!refused) {
      refused = true;
      return reply({}, 429, { "retry-after": "0.01" });
    }
    const html = `<div class="mw-parser-output"><aside class="portable-infobox"><div data-source="debut"><div class="pi-data-value">Five Nights at Freddy's</div></div></aside><p>Foxy is a pirate animatronic who hides behind a curtain.</p></div>`;
    return reply({ parse: { title: "Foxy", text: { "*": html } } });
  });

  const none = { placeCategories: [], movieCategories: [], bookCategories: [], gameCategories: [] };
  const data = await fetchLoreData({ characterCategories: ["FNaF1: Bots"], ...none });
  assert.deepEqual(data.characters, [
    {
      name: "Foxy",
      category: "character",
      game: "FNaF 1",
      type: "animatronic",
      appearsIn: ["FNaF 1", "FNaF 2"],
      image: "foxy.png",
      shortDescription: "Foxy is a pirate animatronic who hides behind a curtain.",
    },
  ]);
  assert.equal(calls.filter((q) => q.prop === "categories|pageimages").length, 2);
});
