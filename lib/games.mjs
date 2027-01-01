// The minigames that keep a high score table, and the rules for a score.
// Shared by /api/scores and the site.

// The cap is above what a very good round can reach. Scores are counted
// in the visitor's browser, so this only turns away obvious nonsense.
export const GAMES = {
  "whack-a-plush": { maxScore: 30_000 },
  "night-shift": { maxScore: 9_000 },
  "pizza-box-tower": { maxScore: 50_000 },
  "run-foxy-run": { maxScore: 50_000 }, // metres
};

export const TOP_SCORES = 5;

export function isValidScore(game, score) {
  return Object.hasOwn(GAMES, game) && Number.isInteger(score) && score > 0 && score <= GAMES[game].maxScore;
}
