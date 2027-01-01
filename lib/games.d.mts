export type GameId = "whack-a-plush" | "night-shift";
export const GAMES: Record<GameId, { maxScore: number }>;
export const TOP_SCORES: number;
export function cleanInitials(value: unknown): string | null;
export function isValidScore(game: string, score: unknown): boolean;
