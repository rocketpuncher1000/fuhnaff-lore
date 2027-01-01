# The FNAF Lore Archive

A security-camera-styled archive of Five Nights at Freddy's characters, places, movies, books and games. React and Vite on the front, Vercel Functions and Neon Postgres behind it.

## How the data flows

- **Neon** holds the entries (`lore_entries`) and visitors' fear ratings (`lore_ratings`) and minigame high scores (`game_scores`). The tables are in [`lib/db/schema.sql`](lib/db/schema.sql).
- **`/api/lore`** sends every entry to the site. Vercel caches it for five minutes, so an edit in Neon can take that long to show. The longer text comes separately from `/api/lore?part=long`.
- **`/api/ratings`** reads and saves ratings, one per browser per entry.
- **`/api/scores`** reads and saves minigame high scores: each browser's best per game, with no name. A browser remembers the random id of its own row, so only the player sees which one is theirs. Scores are counted in the browser, so a determined visitor can fake one; delete the row in Neon if that happens.
- **`/api/sync`** refreshes the entries from the [FNAF Fandom wiki](https://freddy-fazbears-pizza.fandom.com) once a day. It never deletes an entry.
- **Pictures** come from the Fandom wiki's image server. On Vercel they go through Vercel's image resizer first (`/_vercel/image`, set up under `images` in `vercel.json`): it makes a WebP copy of each picture at four widths and keeps it on Vercel's CDN for 31 days. If that fails, for example once the free Hobby allowance of 5,000 new copies a month runs out, the site falls back to Fandom's own copy. The daily refresh makes copies ahead of visitors; after a new deployment, `npm run warm:pictures -- https://your-site.vercel.app` makes them all at once.
- **`/lore.json`** and **`/lore-long.json`** are written by each Vercel build and show the cards and the case board at once, while `/api/lore` checks for newer edits.
- **`lib/lore/snapshot.json`** is a saved copy. It fills an empty database, and the site shows it when there is no database or the database is down.

## Setting up on Vercel

1. In the Vercel project, open **Storage** and add **Neon**. This sets `DATABASE_URL`.
2. Add an environment variable named `CRON_SECRET`: 16 or more random letters and numbers. The daily wiki refresh stays off without it.
3. Redeploy. The build creates the tables and loads the entries.

## Changing the lore

Edit rows of `lore_entries` in the Neon console.

- Set `locked` to `true` on any row you edit, or the next wiki refresh will overwrite it.
- Set `hidden` to `true` to take a card off the site.

## Pictures, GIFs and videos

- **Backgrounds:** a picture with a transparent background gets a small stage set behind it, chosen by game in [`src/lib/backdrops.ts`](src/lib/backdrops.ts).
- **GIFs** work like any other picture. Prefer a video for anything longer than a second or two: the same clip is often ten times smaller.
- **Videos** play on the open card, muted and looping, in place of the picture. Put a short MP4 (H.264, a few MB at most) in `public/media/`, deploy, then in Neon run:

  ```sql
  update lore_entries set details = details || '{"video": "/media/your-clip.mp4"}' where id = 'character/foxy-the-pirate';
  ```

- **`/media-test.html`** on the live site times each kind of media on the device you open it with.

- **Trailers** are YouTube videos under the text of an opened card, loaded only when someone presses play. They are listed in [`lib/lore/media.mjs`](lib/lore/media.mjs), with pictures for entries whose wiki page has no main picture. Both are added as entries are sent out, so the daily refresh can't remove them, and a picture set in Neon or found on the wiki wins. Only list videos from the channel of whoever made the work.

## The case board

The **Case board** in the side menu pins files to a corkboard. Red string joins two files when one's text names the other, using the same links the open cards show, so new links from the wiki appear on their own. The case folders, their sticky-note leads and theories, and the clearance each note needs are in [`src/lib/board.ts`](src/lib/board.ts): add a case there by listing entry ids (`category/slug`) and its notes. Pins that visitors drag are remembered in their browser. With a finger, dragging pans the board and holding a pin picks it up; panning and zooming move one CSS transform outside React ([`CorkBoard.tsx`](src/components/CorkBoard.tsx)), which keeps them smooth on phones.

## Minigames

**Minigames** in the side menu opens the arcade (`?play=all`). Each game is a folder in [`src/games`](src/games), with its rules in a file of their own that the tests can run:

- **Whack-a-Plush:** points, timing and how often each plushie shows are in [`whack/engine.ts`](src/games/whack/engine.ts). The cabinet and the plushies are built from shapes in code with Three.js, which is only downloaded when someone plays.
- **Night shift quiz:** the nights, power costs and question types are in [`nightShift/rules.ts`](src/games/nightShift/rules.ts). Questions come from the archive's own files, within the reader's clearance. Losing a night plays a 3D jumpscare with one of five original animatronics. Which one belongs to which night, and how long each scene runs, is in [`scenes.ts`](src/games/nightShift/scenes.ts); what happens in them is in [`scare.ts`](src/games/nightShift/scare.ts), the security office in [`office.ts`](src/games/nightShift/office.ts) and the characters in [`cast/`](src/games/nightShift/cast). Running out of power always plays the music box scene. **Watch all six jumpscares** on the quiz's first page plays them in order.

- **Pizza Box Tower:** the slide speed, how close counts as lined up, and the points are in [`tower/engine.ts`](src/games/tower/engine.ts).
- **Run, Foxy, Run!:** the speed, the jump and the obstacles are in [`run/engine.ts`](src/games/run/engine.ts). A test plays 4 km of random course to prove that it can always be cleared.

To add a 3D game, write its rules and its scene, and wrap them with [`useArcade`](src/games/arcade/useArcade.ts) and [`ArcadeShell`](src/games/arcade/ArcadeShell.tsx), which bring the drawing loop, pausing, scoreboard and high scores. Then add a cabinet in [`GamesPage.tsx`](src/games/GamesPage.tsx), its title in `App.tsx`, and its id and score cap in [`lib/games.mjs`](lib/games.mjs).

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
