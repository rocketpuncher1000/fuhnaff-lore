import { Pause } from "lucide-react";
import { useSyncExternalStore, type PointerEvent, type ReactNode, type RefObject } from "react";
import GameBar from "../GameBar";
import { HighScoreBoard, PlaceNews } from "../HighScores";
import LedText from "../LedText";
import type { Score } from "../useScores";
import { useSound } from "../useSound";
import type { Phase, Readout } from "./useArcade";

type Display = { label: string; text: string; className: string };

type Props = {
  title: string;
  label: string; // the scene, for screen readers
  canvasRef: RefObject<HTMLCanvasElement | null>;
  phase: Phase;
  broken: boolean;
  readout: Readout;
  readouts: (readout: string) => Display[];
  help: ReactNode;
  intro: { title: string; text: ReactNode };
  outcome: { score: number; record: boolean; unit: string; rank: string; note: string; facts: [label: string, value: string | number][] } | null;
  top: Score[] | null; // null without a database
  onBack: () => void;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onPress: (e: PointerEvent) => void;
  controls?: ReactNode; // buttons over the scene while playing
};

function Scoreboard({ readout, readouts }: Pick<Props, "readout" | "readouts">) {
  const text = useSyncExternalStore(readout.subscribe, readout.get);
  return (
    <div className="led-board shrink-0 m-2 sm:mx-auto sm:min-w-md flex justify-between gap-5">
      {readouts(text).map(({ label, text, className }) => (
        <div key={label}>
          <p className="led-board-label">{label}</p>
          <LedText text={text} className={`h-6 sm:h-7 mt-1.5 ${className}`} />
        </div>
      ))}
    </div>
  );
}

// The frame around a 3D game: its bar, the digital scoreboard, the high scores
// and the sheets before and after a round.
export default function ArcadeShell(props: Props) {
  const { title, phase, broken, help, intro, outcome, top, onStart } = props;
  const [muted, setMuted] = useSound();
  return (
    <div className="h-full flex flex-col">
      <GameBar title={title} onBack={props.onBack} muted={muted} onMuted={setMuted}>
        {phase === "playing" && (
          <button type="button" onClick={props.onPause} aria-label="Pause" title="Pause" className="panel-toggle">
            <Pause className="w-5 h-5" />
          </button>
        )}
      </GameBar>

      <div className="flex-1 min-h-0 flex">
        <aside className="hidden lg:flex w-64 shrink-0 flex-col gap-5 p-4 overflow-y-auto border-r border-hairline">
          <div>
            <h2 className="font-display text-lg mb-2">How to play</h2>
            {help}
          </div>
          {top && <HighScoreBoard scores={top} />}
        </aside>

        <div className="flex-1 min-w-0 flex flex-col">
          <Scoreboard readout={props.readout} readouts={props.readouts} />
          <div className="relative flex-1 min-h-0 overflow-hidden arcade-room">
            <canvas
              ref={props.canvasRef}
              role="img"
              aria-label={props.label}
              className={`absolute inset-0 w-full h-full select-none ${phase === "playing" ? "touch-none cursor-pointer" : ""}`}
              onPointerDown={props.onPress}
              onContextMenu={(e) => e.preventDefault()}
            />
            <div aria-hidden="true" className="arcade-gloom" />
            {phase === "playing" && props.controls}

            {broken && (
              <div className="absolute inset-0 grid place-items-center p-6">
                <p className="game-sheet">This game needs 3D graphics (WebGL), and this browser has them turned off. The night shift quiz works without them.</p>
              </div>
            )}

            {!broken && (phase === "ready" || phase === "paused" || phase === "done") && (
              <div className="absolute inset-0 overflow-y-auto flex flex-col">
                <div className="game-sheet m-auto max-lg:mb-3 w-[min(26rem,calc(100%-1.5rem))]">
                  {phase === "ready" && (
                    <>
                      <h2 className="font-display text-2xl">{intro.title}</h2>
                      <p className="mt-1 text-sm text-muted">{intro.text}</p>
                      <div className="lg:hidden mt-3">{help}</div>
                      <button type="button" onClick={onStart} className="game-start mt-4">
                        Start
                      </button>
                    </>
                  )}
                  {phase === "paused" && (
                    <>
                      <h2 className="font-display text-2xl">Paused</h2>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button type="button" autoFocus onClick={props.onResume} className="game-button is-main">
                          Keep playing
                        </button>
                        <button type="button" onClick={onStart} className="game-button">
                          Start over
                        </button>
                      </div>
                    </>
                  )}
                  {phase === "done" && outcome && (
                    <div className="flex flex-col gap-4">
                      <div className="led-board text-center" role="status">
                        <p className="led-board-label">{outcome.record ? "New best score" : "Final score"}</p>
                        <LedText
                          text={String(outcome.score).padStart(5, "0")}
                          label={`${outcome.score} ${outcome.unit}`}
                          className="h-14 mx-auto mt-2 text-led"
                        />
                        <p className="led-board-label mt-3">{outcome.rank}</p>
                      </div>
                      <p className="text-sm">{outcome.note}</p>
                      <dl className="grid grid-cols-3 text-center font-mono">
                        {outcome.facts.map(([label, value]) => (
                          <div key={label} className="flex flex-col-reverse">
                            <dt className="text-[11px] text-muted">{label}</dt>
                            <dd className="text-lg tabular-nums">{value}</dd>
                          </div>
                        ))}
                      </dl>
                      {top && <PlaceNews scores={top} score={outcome.score} />}
                      {top && <HighScoreBoard scores={top} className="lg:hidden" />}
                      <div className="flex flex-wrap gap-2">
                        <button type="button" autoFocus onClick={onStart} className="game-button is-main">
                          Play again
                        </button>
                        <button type="button" onClick={props.onBack} className="game-button">
                          Other games
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
