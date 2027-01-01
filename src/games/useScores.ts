import { useCallback, useEffect, useRef, useState } from "react";
import { useStored } from "@/hooks/useStored";
import { GAMES, TOP_SCORES, type GameId } from "../../lib/games.mjs";

export type Score = { id: string; score: number; mine?: boolean };
type Board = Partial<Record<GameId, Score[]>>;
// This browser's row in the database, remembered so it can find itself on the
// board. Nobody else can tell whose row it is.
type Saved = Partial<Record<GameId, { id: string; score: number; at: number }>>;

export type Scores = {
  enabled: boolean; // false without a database: the games only keep your own best
  top: Board;
  // Saves a score if it beats what this browser has already saved.
  report: (game: GameId, score: number) => void;
};

// The shared copy of the board can be a few minutes old, so a fresh score of
// this browser's is put in its place here.
const FRESH_MS = 10 * 60_000;

function withMine(scores: Score[], mine: Saved[GameId]): Score[] {
  if (!mine) return scores;
  const listed = scores.find((s) => s.id === mine.id);
  const fresh = Date.now() - mine.at < FRESH_MS;
  if (!listed && !fresh) return scores;
  const own = { id: mine.id, score: fresh ? mine.score : listed!.score, mine: true };
  return [...scores.filter((s) => s.id !== mine.id), own].sort((a, b) => b.score - a.score).slice(0, TOP_SCORES);
}

// `localBest` reads this browser's own best, to catch up on one that couldn't
// be saved when it was set.
export function useScores(localBest: (game: GameId) => number): Scores {
  const [enabled, setEnabled] = useState(false);
  const [shared, setShared] = useState<Board>({});
  const [saved, setSaved] = useStored<Saved>("savedScores", {});
  const savedRef = useRef(saved);
  const ready = useRef(false);

  const report = useCallback<Scores["report"]>(
    async (game, score) => {
      if (!ready.current || score <= (savedRef.current[game]?.score ?? 0)) return;
      try {
        const res = await fetch("/api/scores", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ game, score }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const { scores, mine } = (await res.json()) as { scores: Board; mine: { id: string; score: number } };
        savedRef.current = { ...savedRef.current, [game]: { ...mine, at: Date.now() } };
        setSaved(savedRef.current);
        setShared(scores);
      } catch (err) {
        console.warn("High score not saved, will try again next visit:", err);
      }
    },
    [setSaved]
  );

  useEffect(() => {
    const stop = new AbortController();
    fetch("/api/scores", { signal: stop.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then(async (data: { enabled: boolean; scores: Board }) => {
        setEnabled(data.enabled);
        setShared(data.scores);
        ready.current = data.enabled;
        for (const game of Object.keys(GAMES) as GameId[]) await report(game, localBest(game));
      })
      .catch(() => {}); // no API or no database: no board
    return () => stop.abort();
  }, [report, localBest]);

  const top = Object.fromEntries(
    (Object.keys(GAMES) as GameId[]).map((game) => [game, withMine(shared[game] ?? [], saved[game])])
  ) as Board;
  return { enabled, top, report };
}
