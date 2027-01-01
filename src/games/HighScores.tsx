import LedText from "./LedText";
import type { Score } from "./useScores";

const PLACES = ["1st", "2nd", "3rd", "4th", "5th"];

const say = (row: Score | undefined, place: number) =>
  row ? `${PLACES[place]}: ${row.score} points${row.mine ? ", your score" : ""}` : `${PLACES[place]}: nobody yet`;

// The top five: a podium for the first three and two rows under it. Nobody is
// named; only your own score is marked, and only on the device that set it.
export function HighScoreBoard({ scores, className = "" }: { scores: Score[]; className?: string }) {
  return (
    <section aria-label="High scores" className={`led-board ${className}`}>
      <h3 className="led-board-label text-center">Top 5</h3>
      <ol className="podium">
        {[0, 1, 2].map((place) => {
          const row = scores[place];
          return (
            <li key={place} aria-label={say(row, place)} data-place={place + 1} data-mine={row?.mine}>
              {row?.mine && <span className="you-tag">You</span>}
              <LedText text={row ? String(row.score) : "---"} className="h-4 text-led" />
              <span className="podium-step">{place + 1}</span>
            </li>
          );
        })}
      </ol>
      <ol start={4} className="mt-2 flex flex-col gap-1">
        {[3, 4].map((place) => {
          const row = scores[place];
          return (
            <li key={place} aria-label={say(row, place)} className="flex items-center gap-2 px-1 py-1 text-led">
              <span className="w-4 font-stamp text-lg leading-none text-muted">{place + 1}</span>
              {row?.mine && <span className="you-tag">You</span>}
              <LedText text={row ? String(row.score) : "---"} className="h-4 ml-auto" />
            </li>
          );
        })}
      </ol>
    </section>
  );
}

// After a game: says so when the score just made the board.
export function PlaceNews({ scores, score }: { scores: Score[]; score: number }) {
  const place = scores.findIndex((s) => s.mine && s.score === score);
  return (
    <p role="status" className="font-mono text-sm text-marquee empty:hidden">
      {place >= 0 && score > 0 && `That's ${PLACES[place]} place on the board.`}
    </p>
  );
}
