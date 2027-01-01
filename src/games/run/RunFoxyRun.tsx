import { ArrowDown, ArrowUp } from "lucide-react";
import { useCallback, useEffect, type PointerEvent } from "react";
import ArcadeShell from "../arcade/ArcadeShell";
import { useArcade, type Cabinet } from "../arcade/useArcade";
import { sounds } from "../sound";
import type { GameProps } from "../types";
import { HIT_BY, duck, jump, metres, newGame, rankFor, step, type Game } from "./engine";
import { createScene } from "./scene";

const cabinet: Cabinet<Game, ReturnType<typeof createScene>> = {
  id: "run-foxy-run",
  bestKey: "foxyBest",
  newGame,
  createScene,
  score: metres,
  readout: (game) => `${metres(game)}|${Math.round(game.speed * 3.6)}`,
  advance(game, dt, scene) {
    for (const event of step(game, dt)) {
      if (event === "jump") sounds.hop();
      if (event === "hundred") sounds.right();
      if (event === "crash") {
        sounds.crash();
        navigator.vibrate?.(60);
      }
      if (event !== "hundred") scene.show[event]();
    }
  },
};

const JUMP_KEYS = [" ", "ArrowUp", "w", "W"];
const DUCK_KEYS = ["ArrowDown", "s", "S"];

export default function RunFoxyRun({ active, scores, onBack, onOpen }: GameProps) {
  const arcade = useArcade(cabinet, { active, report: scores.report });
  const { gameRef, phaseRef, result } = arcade;

  const press = useCallback(() => {
    if (phaseRef.current === "playing") jump(gameRef.current);
  }, [gameRef, phaseRef]);
  const crouch = useCallback((on: boolean) => duck(gameRef.current, on), [gameRef]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      const jumps = JUMP_KEYS.includes(e.key);
      if (phaseRef.current !== "playing" || (!jumps && !DUCK_KEYS.includes(e.key))) return;
      e.preventDefault();
      if (e.repeat) return;
      const down = e.type === "keydown";
      if (!jumps) crouch(down);
      else if (down) press();
    };
    const stand = () => crouch(false); // a key let go elsewhere is never heard
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    window.addEventListener("blur", stand);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      window.removeEventListener("blur", stand);
      stand();
    };
  }, [active, crouch, phaseRef, press]);

  // Two thumbs: duck on the left, jump on the right.
  const hold = (on: () => void, off?: () => void) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      on();
    },
    onPointerUp: off,
    onPointerCancel: off,
    onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
  });

  return (
    <ArcadeShell
      {...arcade}
      title="Run, Foxy, Run!"
      label="Foxy running down a hall of the pizzeria"
      readouts={(readout) => {
        const [distance, speed] = readout.split("|");
        return [
          { label: "Metres", text: distance.padStart(5, "0"), className: "text-led" },
          { label: "Km/h", text: speed.padStart(2), className: "text-crt" },
          { label: "Your best", text: String(Math.max(arcade.best, Number(distance))).padStart(5, "0"), className: "text-amber" },
        ];
      }}
      intro={{ title: "Get Foxy down the hall", text: "He won't stop, and he only gets faster. One bump ends the run." }}
      help={
        <ul className="flex flex-col gap-2 text-sm text-muted">
          <li>
            <strong className="text-parchment">Jump</strong> over scrap, pizza boxes and chairs. Tap, click, or press Space.
          </li>
          <li>
            <strong className="text-parchment">Duck</strong> under tables. Hold the Duck button, or the down arrow.
          </li>
          <li>Duck in the air to land sooner.</li>
          <li>
            <button type="button" onClick={() => onOpen("character/foxy-the-pirate")} className="game-link">
              Read Foxy's file
            </button>
          </li>
        </ul>
      }
      outcome={
        result && {
          score: metres(result.game),
          record: result.record,
          unit: "metres",
          rank: rankFor(metres(result.game)),
          note: result.game.hit ? HIT_BY[result.game.hit] : "",
          facts: [
            ["Top speed", `${Math.round(result.game.speed * 3.6)} km/h`],
            ["Jumps", result.game.jumps],
            ["Your best", arcade.best],
          ],
        }
      }
      top={scores.enabled ? (scores.top["run-foxy-run"] ?? []) : null}
      onBack={onBack}
      onStart={arcade.start}
      onPause={arcade.pause}
      onResume={arcade.resume}
      onPress={press}
      controls={
        <div className="hidden pointer-coarse:flex absolute inset-x-0 bottom-0 p-3 justify-between pointer-events-none">
          <button
            type="button"
            className="thumb-button"
            {...hold(
              () => crouch(true),
              () => crouch(false),
            )}
          >
            <ArrowDown aria-hidden="true" className="w-6 h-6" />
            Duck
          </button>
          <button type="button" className="thumb-button" {...hold(press)}>
            <ArrowUp aria-hidden="true" className="w-6 h-6" />
            Jump
          </button>
        </div>
      }
    />
  );
}
