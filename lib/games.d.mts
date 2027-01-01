export type GameId = "whack-a-plush" | "night-shift" | "pizza-box-tower" | "run-foxy-run";
export const GAMES: Record<GameId, { maxScore: number }>;
export const TOP_SCORES: number;
export function isValidScore(game: string, score: unknown): boolean;
