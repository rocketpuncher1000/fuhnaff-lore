import { useState } from "react";
import { useStored } from "@/hooks/useStored";
import { cleanInitials, type GameId } from "../../lib/games.mjs";
import LedText from "./LedText";
import type { Score, Scores } from "./useScores";

type BoardProps = { scores: Score[]; rows?: number; className?: string };

// The top scores, on a digital scoreboard.
export function HighScoreBoard({ scores, rows = 10, className = "" }: BoardProps) {
  return (
    <section aria-label="High scores" className={`led-board ${className}`}>
      <h3 className="led-board-label text-center">High scores</h3>
      <ol className="mt-2 flex flex-col gap-1.5">
        {Array.from({ length: rows }, (_, i) => {
          const row = scores[i];
          return (
            <li
              key={i}
              aria-label={row ? `${row.initials}, ${row.score} points` : "Empty"}
              className={`flex items-center justify-between gap-3 ${i === 0 ? "text-amber" : "text-led"}`}
            >
              <LedText text={String(i + 1).padStart(2)} className="h-4 opacity-60" />
              <LedText text={row?.initials ?? "---"} className="h-4" />
              <LedText text={String(row?.score ?? 0).padStart(5)} className="h-4" />
            </li>
          );
        })}
      </ol>
    </section>
  );
}

type EntryProps = { game: GameId; score: number; scores: Scores };

// Sign a finished game with three initials, as on an arcade machine.
export function SignScore({ game, score, scores }: EntryProps) {
  const [initials, setInitials] = useStored("initials", "");
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);
  if (!scores.enabled || score <= 0) return null;
  if (state === "saved") {
    return (
      <p role="status" className="font-mono text-sm text-marquee">
        Saved. The board keeps your best score.
      </p>
    );
  }
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        const signed = cleanInitials(initials);
        if (!signed) {
          setError("Use three letters or numbers. Some initials aren't allowed.");
          return;
        }
        setState("saving");
        const problem = await scores.submit(game, signed, score);
        setError(problem);
        setState(problem ? "idle" : "saved");
      }}
    >
      <label className="font-mono text-xs text-muted" htmlFor="initials">
        Your initials
      </label>
      <input
        id="initials"
        value={initials}
        onChange={(e) => setInitials(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
        maxLength={3}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        className="w-20 bg-void border border-hairline rounded-sm px-2 py-2 text-center font-mono text-lg tracking-[0.3em] uppercase text-marquee focus-visible:outline-2 focus-visible:outline-amber"
      />
      <button type="submit" disabled={state === "saving"} className="game-button">
        {state === "saving" ? "Saving…" : "Save score"}
      </button>
      {error && (
        <p role="alert" className="w-full font-mono text-xs text-amber">
          {error}
        </p>
      )}
    </form>
  );
}
