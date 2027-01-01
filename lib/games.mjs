// The minigames that keep a high score table, and the rules for a score.
// Shared by /api/scores and the site.

// The cap is a little above what a perfect round can reach. Scores are counted
// in the visitor's browser, so this only turns away obvious nonsense.
export const GAMES = {
  "whack-a-plush": { maxScore: 30_000 },
  "night-shift": { maxScore: 9_000 },
};

export const TOP_SCORES = 5;

export function isValidScore(game, score) {
  return Object.hasOwn(GAMES, game) && Number.isInteger(score) && score > 0 && score <= GAMES[game].maxScore;
}
