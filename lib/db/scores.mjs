import { GAMES, TOP_SCORES } from "../games.mjs";

// { [game]: [{ initials, score }] }, best first. A game nobody has played yet
// gets an empty list.
export async function listScores(db) {
  const { rows } = await db.query(
    `select game, initials, score
       from (select *, row_number() over (partition by game order by score desc, updated_at) as place
               from game_scores) ranked
      where place <= $1
      order by game, place`,
    [TOP_SCORES],
  );
  const scores = Object.fromEntries(Object.keys(GAMES).map((game) => [game, []]));
  for (const { game, initials, score } of rows) scores[game]?.push({ initials, score });
  return scores;
}

// Each browser keeps only its best score per game.
export async function saveScore(db, { game, visitorId, initials, score }) {
  await db.query(
    `insert into game_scores (game, visitor_id, initials, score) values ($1, $2, $3, $4)
     on conflict (game, visitor_id) do update
       set initials = excluded.initials, score = excluded.score, updated_at = now()
     where excluded.score > game_scores.score`,
    [game, visitorId, initials, score],
  );
}
