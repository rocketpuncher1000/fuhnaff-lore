import { useCallback, useEffect } from "react";
import ArcadeShell from "../arcade/ArcadeShell";
import { useArcade, type Cabinet } from "../arcade/useArcade";
import { sounds } from "../sound";
import type { GameProps } from "../types";
import { REGROW_EVERY, boxesIn, drop, newGame, rankFor, step, type Game } from "./engine";
import { createScene } from "./scene";

const cabinet: Cabinet<Game, ReturnType<typeof createScene>> = {
  id: "pizza-box-tower",
  bestKey: "towerBest",
  newGame,
  createScene,
  score: (game) => game.score,
  readout: (game) => `${game.score}|${boxesIn(game)}|${game.perfects}`,
  advance(game, dt, scene) {
    const landing = step(game, dt);
    if (!landing) return;
    scene.landed(game, landing);
    if (landing.type === "perfect") {
      sounds.perfect(game.perfects);
      if (landing.grew) sounds.golden();
      navigator.vibrate?.(12);
    } else if (landing.type === "cut") sounds.thud();
    else sounds.wrong();
  },
};

export default function PizzaBoxTower({ active, scores, onBack }: GameProps) {
  const arcade = useArcade(cabinet, { active, report: scores.report });
  const { gameRef, phaseRef, result } = arcade;

  const letGo = useCallback(() => {
    if (phaseRef.current === "playing" && drop(gameRef.current)) sounds.whoosh();
  }, [gameRef, phaseRef]);

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current !== "playing" || ![" ", "Enter", "ArrowDown"].includes(e.key)) return;
      e.preventDefault();
      if (!e.repeat) letGo();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, letGo, phaseRef]);

  return (
    <ArcadeShell
      {...arcade}
      title="Pizza Box Tower"
      label="A tower of pizza boxes"
      readouts={(readout) => {
        const [score, boxes, perfects] = readout.split("|");
        return [
          { label: "Score", text: score.padStart(5, "0"), className: "text-led" },
          { label: "Boxes", text: boxes.padStart(3), className: "text-amber" },
          { label: "Perfect", text: `X${perfects.padStart(2, "0")}`, className: "text-crt" },
        ];
      }}
      intro={{ title: "Stack the pizza boxes", text: "A box slides above the tower. Let it fall when it lines up with the one below." }}
      help={
        <ul className="flex flex-col gap-2 text-sm text-muted">
          <li>Tap the screen, click, or press Space to drop a box.</li>
          <li>Whatever hangs over the edge is sliced off, and the next boxes are that much smaller.</li>
          <li>Line up {REGROW_EVERY} in a row and the boxes grow back a little.</li>
          <li>Miss the tower and it's over.</li>
        </ul>
      }
      outcome={
        result && {
          score: result.game.score,
          record: result.record,
          unit: "points",
          rank: rankFor(boxesIn(result.game)),
          note: "That box missed the tower.",
          facts: [
            ["Boxes", boxesIn(result.game)],
            ["Perfect in a row", result.game.bestPerfects],
            ["Your best", arcade.best],
          ],
        }
      }
      top={scores.enabled ? (scores.top["pizza-box-tower"] ?? []) : null}
      onBack={onBack}
      onStart={arcade.start}
      onPause={arcade.pause}
      onResume={arcade.resume}
      onPress={letGo}
    />
  );
}
