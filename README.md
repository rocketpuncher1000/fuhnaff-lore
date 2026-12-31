# The FNAF Lore Archive

A security-camera-styled archive of Five Nights at Freddy's characters, places, movies, books and games. React and Vite on the front, Vercel Functions and Neon Postgres behind it.

## How the data flows

- **Neon** holds the entries (`lore_entries`) and visitors' fear ratings (`lore_ratings`). The tables are in [`lib/db/schema.sql`](lib/db/schema.sql).
- **`/api/lore`** sends every entry to the site. Vercel caches it for five minutes, so an edit in Neon can take that long to show. The longer text comes separately from `/api/lore?part=long`.
- **`/api/ratings`** reads and saves ratings, one per browser per entry.
- **`/api/sync`** refreshes the entries from the [FNAF Fandom wiki](https://freddy-fazbears-pizza.fandom.com) once a day. It never deletes an entry.
- **Pictures** come from the Fandom wiki's image server. On Vercel they go through Vercel's image resizer first (`/_vercel/image`, set up under `images` in `vercel.json`): it makes a WebP copy of each picture at four widths and keeps it on Vercel's CDN for 31 days. If that fails, for example once the free Hobby allowance of 5,000 new copies a month runs out, the site falls back to Fandom's own copy.
- **`lib/lore/snapshot.json`** is a saved copy. It fills an empty database, and the site shows it when there is no database or the database is down.

## Setting up on Vercel

1. In the Vercel project, open **Storage** and add **Neon**. This sets `DATABASE_URL`.
2. Add an environment variable named `CRON_SECRET`: 16 or more random letters and numbers. The daily wiki refresh stays off without it.
3. Redeploy. The build creates the tables and loads the entries.

## Changing the lore

Edit rows of `lore_entries` in the Neon console.

- Set `locked` to `true` on any row you edit, or the next wiki refresh will overwrite it.
- Set `hidden` to `true` to take a card off the site.

## The case board

The **Case board** tab pins files to a corkboard. Red string joins two files when one's text names the other, using the same links the open cards show, so new links from the wiki appear on their own. The case folders, their sticky-note leads and theories, and the clearance each note needs are in [`src/lib/board.ts`](src/lib/board.ts): add a case there by listing entry ids (`category/slug`) and its notes. Pins that visitors drag are remembered in their browser.

## Working on it locally

```sh
npm install
npm run dev          # site only, using the saved copy
npm run dev:vercel   # site and API; run `npx vercel env pull .env.local` first
npm test
npm run lint
npm run build
```

`npm run db:setup` creates and fills the tables by hand. `npm run fetch:lore` refreshes the saved copy from the wiki.

Lore text is adapted from the Five Nights at Freddy's Wiki under CC BY-SA.
