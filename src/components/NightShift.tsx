import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useDialog } from "@/hooks/useDialog";
import { useStored } from "@/hooks/useStored";
import type { LoreCardData } from "@/types/lore";
import FeedImage from "./FeedImage";

const ROUNDS = 6; // midnight to 6 AM
const BLUR = [28, 14, 5]; // px, one step per signal boost
const POINTS = [3, 2, 1]; // for a right answer at each step

type Round = { answer: LoreCardData; options: LoreCardData[] };

function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function deal(characters: LoreCardData[]): Round[] {
  return shuffle(characters)
    .slice(0, ROUNDS)
    .map((answer) => {
      // Wrong answers from the same games are harder to rule out.
      const others = shuffle(characters.filter((c) => c !== answer));
      const sameGame = others.filter((c) => c.appearsIn.some((g) => answer.appearsIn.includes(g)));
      const decoys = [...new Set([...sameGame, ...others])].slice(0, 3);
      return { answer, options: shuffle([answer, ...decoys]) };
    });
}

const hour = (round: number) => `${round === 0 ? 12 : round} AM`;

type Props = { characters: LoreCardData[]; onClose: () => void; onOpen: (id: string) => void };

export default function NightShift({ characters, onClose, onOpen }: Props) {
  const dialogRef = useDialog<HTMLDivElement>();
  const [rounds, setRounds] = useState(() => deal(characters));
  const [current, setCurrent] = useState(0);
  const [boosts, setBoosts] = useState(0);
  const [picked, setPicked] = useState<LoreCardData | null>(null);
  const [score, setScore] = useState(0);
  const [best, setBest] = useStored("nightShiftBest", 0);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const finished = current >= rounds.length;
  const round = rounds[current];

  function pick(option: LoreCardData) {
    if (picked) return;
    setPicked(option);
    if (option !== round.answer) return;
    const total = score + POINTS[boosts];
    setScore(total);
    if (total > best) setBest(total);
  }
  function next() {
    setCurrent((n) => n + 1);
    setBoosts(0);
    setPicked(null);
  }
  function restart() {
    setRounds(deal(characters));
    setCurrent(0);
    setBoosts(0);
    setPicked(null);
    setScore(0);
  }

  const button =
    "font-mono text-sm bg-panel-raised border border-hairline hover:border-marquee px-4 py-3 rounded-sm cursor-pointer disabled:cursor-default";

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Night shift quiz"
      tabIndex={-1}
      className="fixed outline-none isolate inset-0 z-50 bg-void scanlines text-parchment overflow-y-auto"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="fixed top-4 right-4 z-10 bg-signal hover:brightness-110 p-2 rounded-sm cursor-pointer"
      >
        <X />
      </button>

      <div className="min-h-screen max-w-xl mx-auto flex flex-col justify-center gap-5 p-6">
        <div className="flex items-baseline justify-between pr-12">
          <p className="font-display text-5xl">{hour(Math.min(current, ROUNDS))}</p>
          <p className="font-mono text-xs text-muted tabular-nums">
            Score {score} · Best {best}
          </p>
        </div>

        {finished ? (
          <>
            <p className="text-lg">
              You made it to 6 AM with {score} of {rounds.length * POINTS[0]} points.
            </p>
            <div className="flex gap-3">
              <button type="button" onClick={restart} className={button}>
                Work another night
              </button>
              <button type="button" onClick={onClose} className={button}>
                Clock out
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="text-muted">
              Who is on camera? Answer early for {POINTS[0]} points. Each signal boost clears the picture and costs one.
            </p>
            <div className="relative viewfinder aspect-[4/3] bg-panel border border-hairline rounded-sm overflow-hidden">
              <div
                key={round.answer.id}
                className="w-full h-full flex items-center justify-center"
                style={{ filter: picked ? "none" : `blur(${BLUR[boosts]}px) grayscale(1)` }}
              >
                <FeedImage
                  src={round.answer.image}
                  alt={picked ? round.answer.name : "Blurred camera feed"}
                  width={600}
                  className="p-4"
                  eager
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {round.options.map((option) => {
                const right = picked && option === round.answer;
                const wrong = option === picked && !right;
                return (
                  <button
                    key={option.id}
                    type="button"
                    disabled={!!picked}
                    onClick={() => pick(option)}
                    className={`${button} text-left ${right ? "border-marquee text-marquee" : ""} ${
                      wrong ? "border-signal line-through" : ""
                    }`}
                  >
                    {option.name}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3 min-h-12" aria-live="polite">
              {picked ? (
                <>
                  <button type="button" onClick={next} className={`${button} border-marquee`}>
                    {current === rounds.length - 1 ? "Finish the shift" : "Next hour"}
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpen(round.answer.id)}
                    className="font-mono text-xs text-marquee underline cursor-pointer"
                  >
                    Read the file on {round.answer.name}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setBoosts((n) => n + 1)}
                  disabled={boosts === BLUR.length - 1}
                  className={`${button} disabled:opacity-40`}
                >
                  Boost signal
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
