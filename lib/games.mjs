// The minigames that keep a high score table, and the rules for a score.
// Shared by /api/scores and the site.

// The cap is a little above what a perfect round can reach. Scores are counted
// in the visitor's browser, so this only turns away obvious nonsense.
export const GAMES = {
  "whack-a-plush": { maxScore: 30_000 },
  "night-shift": { maxScore: 9_000 },
};

export const TOP_SCORES = 10;

const BLOCKED = new Set(
  "ASS CUM FAG FCK FUC FUK FUX KKK NGR NIG TIT SEX CNT DIK DIC COK COC JIZ JEW GAY RAP PUS SLT HOE KYS".split(" "),
);

// Three letters or digits, arcade style. Returns null when they can't be used.
export function cleanInitials(value) {
  if (typeof value !== "string") return null;
  const initials = value.trim().toUpperCase();
  return /^[A-Z0-9]{3}$/.test(initials) && !BLOCKED.has(initials) ? initials : null;
}

export function isValidScore(game, score) {
  return Object.hasOwn(GAMES, game) && Number.isInteger(score) && score > 0 && score <= GAMES[game].maxScore;
}
