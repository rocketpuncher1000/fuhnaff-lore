import { useCallback, useEffect, useState } from "react";
import type { GameId } from "../../lib/games.mjs";

export type Score = { initials: string; score: number };
export type Scores = {
  enabled: boolean; // false without a database: the games only keep your own best
  top: Partial<Record<GameId, Score[]>>;
  // Resolves to an error to show, or null when it's saved.
  submit: (game: GameId, initials: string, score: number) => Promise<string | null>;
};

export function useScores(): Scores {
  const [enabled, setEnabled] = useState(false);
  const [top, setTop] = useState<Scores["top"]>({});

  useEffect(() => {
    fetch("/api/scores")
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((data: { enabled: boolean; scores: Scores["top"] }) => {
        setEnabled(data.enabled);
        setTop(data.scores);
      })
      .catch(() => setEnabled(false));
  }, []);

  const submit = useCallback<Scores["submit"]>(async (game, initials, score) => {
    try {
      const res = await fetch("/api/scores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ game, initials, score }),
      });
      const data = (await res.json()) as { scores?: Scores["top"]; error?: string };
      if (!res.ok || !data.scores) return data.error ?? "That didn't save. Try again.";
      setTop(data.scores);
      return null;
    } catch {
      return "That didn't save. Check your connection and try again.";
    }
  }, []);

  return { enabled, top, submit };
}
