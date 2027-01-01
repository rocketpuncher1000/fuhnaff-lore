import { GAMES, TOP_SCORES } from "../games.mjs";

// { [game]: [{ id, score }] }, best first. The id is random and says nothing
// about the player; only the browser that set the score knows it's theirs.
// A game nobody has played yet gets an empty list.
export async function listScores(db) {
  const { rows } = await db.query(
    `select game, entry_id, score
       from (select *, row_number() over (partition by game order by score desc, updated_at) as place
               from game_scores) ranked
      where place <= $1
      order by game, place`,
    [TOP_SCORES],
  );
  const scores = Object.fromEntries(Object.keys(GAMES).map((game) => [game, []]));
  for (const { game, entry_id, score } of rows) scores[game]?.push({ id: entry_id, score });
  return scores;
}

// Each browser keeps only its best score per game. Returns that best.
export async function saveScore(db, { game, visitorId, score }) {
  const { rows } = await db.query(
    `insert into game_scores (game, visitor_id, score) values ($1, $2, $3)
     on conflict (game, visitor_id) do update
       set score = greatest(game_scores.score, excluded.score),
           updated_at = case when excluded.score > game_scores.score then now() else game_scores.updated_at end
     returning entry_id, score`,
    [game, visitorId, score],
  );
  return { id: rows[0].entry_id, score: rows[0].score };
}
