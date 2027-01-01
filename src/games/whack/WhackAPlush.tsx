import { Pause } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useStored } from "@/hooks/useStored";
import GameBar from "../GameBar";
import { HighScoreBoard, PlaceNews } from "../HighScores";
import LedText from "../LedText";
import { sounds, unlock } from "../sound";
import type { GameProps } from "../types";
import { useSound } from "../useSound";
import { BB_PENALTY, KINDS, PLUSHIES, isRush, multiplier, newGame, rankFor, step, whack, type Game, type Kind } from "./engine";
import { createScene, type Scene } from "./scene";

type Phase = "ready" | "countdown" | "playing" | "paused" | "done";

// The number pad, and the same square of letters for laptops. Back row first.
const KEYS = ["789", "456", "123"].join("");
const LETTERS = "qweasdzxc";

const pad = (n: number, width: number) => String(Math.floor(n)).padStart(width, "0");

// A few plushies up, for the cabinet before anyone plays.
function shopWindow(): Game {
  const game = newGame();
  (["foxy", null, "bonnie", null, "golden", null, "chica", null, "freddy"] as (Kind | null)[]).forEach((kind, i) => {
    if (kind) game.slots[i] = { kind, state: "up", hitsLeft: 1, age: 1, stay: Infinity };
  });
  return game;
}

export default function WhackAPlush({ active, scores, onBack, onOpen }: GameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<Scene | null>(null);
  const gameRef = useRef<Game>(shopWindow());
  const [phase, setPhase] = useState<Phase>("ready");
  const phaseRef = useRef<Phase>("ready");
  const [count, setCount] = useState(3);
  const [result, setResult] = useState<{ game: Game; record: boolean } | null>(null);
  const [pictures, setPictures] = useState<Partial<Record<Kind, string>>>({});
  const [broken, setBroken] = useState(false);
  const [best, setBest] = useStored("whackBest", 0);
  const bestRef = useRef(best);
  const [muted, setMuted] = useSound();
  const calm = useMediaQuery("(prefers-reduced-motion: reduce)");

  const go = useCallback((next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const { report } = scores;
  const finish = useCallback(() => {
    const game = gameRef.current;
    const record = game.score > bestRef.current;
    if (record) {
      bestRef.current = game.score;
      setBest(game.score);
      report("whack-a-plush", game.score);
    }
    sounds.win();
    setResult({ game, record });
    go("done");
  }, [go, setBest, report]);

  // The drawing loop. Only the scoreboard inside the scene changes each frame,
  // so React stays out of it.
  useEffect(() => {
    const canvas = canvasRef.current!;
    let scene: Scene;
    try {
      scene = createScene(canvas, { calm });
    } catch (err) {
      console.warn("No 3D here:", err);
      setBroken(true);
      return;
    }
    sceneRef.current = scene;
    setPictures(scene.portraits());

    const box = canvas.parentElement!;
    const fit = () => scene.resize(box.clientWidth, box.clientHeight);
    const watcher = new ResizeObserver(fit);
    watcher.observe(box);
    fit();

    let frame = 0;
    let last = performance.now();
    let lastSecond = 0;
    let pace = 16; // ms a frame, averaged
    let settled = 0;
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const idle = phaseRef.current !== "playing";
      // Half the frames will do when nobody is playing.
      if (idle && now - last < 30) return;
      if (!idle) {
        pace += (now - last - pace) * 0.05;
        if (++settled > 60 && pace > 26) {
          scene.soften();
          settled = 0;
        }
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const game = gameRef.current;
      if (phaseRef.current === "playing") {
        const rushing = isRush(game);
        step(game, dt);
        const second = Math.ceil(game.timeLeft);
        if (isRush(game) && !rushing) sounds.rush();
        else if (isRush(game) && second !== lastSecond) sounds.tick();
        lastSecond = second;
        if (game.over) finish();
      }
      scene.setBoard({
        time: pad(Math.ceil(game.timeLeft), 2),
        score: pad(game.score, 5),
        combo: `X${multiplier(game.combo)}:${pad(Math.min(game.combo, 99), 2)}`,
        best: pad(Math.max(bestRef.current, game.score), 5),
        rush: isRush(game),
      });
      scene.render(game.slots, phaseRef.current === "paused" ? 0 : dt);
    };
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      watcher.disconnect();
      scene.dispose();
      sceneRef.current = null;
    };
  }, [calm, finish]);

  // Three, two, one.
  useEffect(() => {
    if (phase !== "countdown") return;
    if (count === 0) {
      sounds.go();
      go("playing");
      return;
    }
    sounds.count();
    const id = setTimeout(() => setCount((n) => n - 1), 700);
    return () => clearTimeout(id);
  }, [phase, count, go]);

  // Looking away stops the clock: another tab, or an opened file.
  useEffect(() => {
    const pause = () => phaseRef.current === "playing" && go("paused");
    if (!active) pause();
    const onHide = () => document.hidden && pause();
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [active, go]);

  const start = () => {
    unlock();
    gameRef.current = newGame();
    setResult(null);
    setCount(3);
    go("countdown");
  };

  const swing = useCallback((hole: number) => {
    const scene = sceneRef.current;
    if (!scene || hole < 0 || phaseRef.current !== "playing") return;
    const game = gameRef.current;
    const outcome = whack(game, hole);
    if (outcome.type === "hit") {
      if (outcome.kind === "golden") sounds.golden();
      sounds.squeak(game.combo);
      scene.strike(hole, `+${outcome.points}`, outcome.kind === "golden" ? "#ffe066" : "#ffffff", true);
      navigator.vibrate?.(12);
    } else if (outcome.type === "crack") {
      sounds.crack();
      scene.strike(hole, "AGAIN!", "#d8e07a", true);
      navigator.vibrate?.(12);
    } else if (outcome.type === "bb") {
      sounds.hello();
      scene.strike(hole, `-${BB_PENALTY} SEC`, "#ff5a4a", true);
      navigator.vibrate?.([30, 40, 30]);
    } else {
      sounds.miss();
      scene.strike(hole, "", "", false);
    }
  }, []);

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const now = phaseRef.current;
      if (e.key === "Escape" || e.key.toLowerCase() === "p") {
        if (now === "playing") go("paused");
        else if (now === "paused") go("playing");
        return;
      }
      if (now !== "playing") return;
      const hole = Math.max(KEYS.indexOf(e.key), LETTERS.indexOf(e.key.toLowerCase()));
      if (hole < 0) return;
      e.preventDefault();
      swing(hole);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, go, swing]);

  const top = scores.top["whack-a-plush"] ?? [];
  const playing = phase === "playing" || phase === "countdown";

  const guide = (
    <ul className="grid grid-cols-2 lg:grid-cols-1 gap-x-3 gap-y-1">
      {KINDS.map((kind) => (
        <li key={kind} className="flex items-center gap-2 min-w-0">
          <span className="w-10 h-10 shrink-0">{pictures[kind] && <img src={pictures[kind]} alt="" className="w-full h-full" />}</span>
          <span className="min-w-0 leading-tight">
            <button type="button" onClick={() => onOpen(PLUSHIES[kind].file)} className="game-link text-sm truncate max-w-full">
              {PLUSHIES[kind].name}
            </button>
            <span className={`block font-mono text-[11px] ${kind === "bb" ? "text-amber" : "text-muted"}`}>{PLUSHIES[kind].tip}</span>
          </span>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="h-full flex flex-col">
      <GameBar title="Whack-a-Plush" onBack={onBack} muted={muted} onMuted={setMuted}>
        {phase === "playing" && (
          <button type="button" onClick={() => go("paused")} aria-label="Pause" title="Pause" className="panel-toggle">
            <Pause className="w-5 h-5" />
          </button>
        )}
      </GameBar>

      <div className="flex-1 min-h-0 flex">
        <aside className="hidden lg:flex w-64 shrink-0 flex-col gap-5 p-4 overflow-y-auto border-r border-hairline">
          <div>
            <h2 className="font-display text-lg mb-2">Plush prizes</h2>
            {guide}
          </div>
          {scores.enabled && <HighScoreBoard scores={top} />}
        </aside>

        <div className="relative flex-1 min-w-0 overflow-hidden arcade-room">
          <canvas
            ref={canvasRef}
            role="img"
            aria-label="Whack-a-Plush arcade cabinet"
            className={`absolute inset-0 w-full h-full select-none ${phase === "playing" ? "touch-none cursor-none" : ""}`}
            onPointerDown={(e) => {
              if (phaseRef.current !== "playing" || !sceneRef.current) return;
              e.preventDefault();
              swing(sceneRef.current.holeUnder(e.clientX, e.clientY));
            }}
            onPointerMove={(e) => e.pointerType === "mouse" && phaseRef.current === "playing" && sceneRef.current?.hover(e.clientX, e.clientY)}
            onPointerLeave={() => sceneRef.current?.leave()}
            onContextMenu={(e) => e.preventDefault()}
          />

          {broken && (
            <div className="absolute inset-0 grid place-items-center p-6">
              <p className="game-sheet">This game needs 3D graphics (WebGL), and this browser has them turned off. The night shift quiz works without them.</p>
            </div>
          )}

          {phase === "countdown" && count > 0 && (
            <div className="absolute inset-0 grid place-items-center pointer-events-none">
              <div className="led-board px-10 py-7">
                <LedText text={String(count)} className="h-28 text-led" />
              </div>
            </div>
          )}

          {!broken && !playing && (
            <div className="absolute inset-0 overflow-y-auto flex flex-col">
              <div className="game-sheet m-auto max-lg:mb-3 w-[min(26rem,calc(100%-1.5rem))]">
                {phase === "ready" && (
                  <>
                    <h2 className="font-display text-2xl">Whack the plushies</h2>
                    <p className="mt-1 text-sm text-muted">
                      You have 60 seconds. Hit 5 in a row for double points, and up to x4 at 20. A miss starts the count again.
                      <span className="hidden pointer-fine:inline"> You can also play on the number pad.</span>
                    </p>
                    <div className="lg:hidden mt-3">{guide}</div>
                    <button type="button" onClick={start} className="game-start mt-4">
                      Start
                    </button>
                  </>
                )}

                {phase === "paused" && (
                  <>
                    <h2 className="font-display text-2xl">Paused</h2>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button type="button" autoFocus onClick={() => go("playing")} className="game-button is-main">
                        Keep whacking
                      </button>
                      <button type="button" onClick={start} className="game-button">
                        Start over
                      </button>
                    </div>
                  </>
                )}

                {phase === "done" && result && (
                  <div className="flex flex-col gap-4">
                    <div className="led-board text-center" role="status">
                      <p className="led-board-label">{result.record ? "New best score" : "Final score"}</p>
                      <LedText text={pad(result.game.score, 5)} label={`${result.game.score} points`} className="h-14 mx-auto mt-2 text-led" />
                      <p className="led-board-label mt-3 text-amber">{rankFor(result.game.score)}</p>
                    </div>
                    <dl className="grid grid-cols-3 text-center font-mono">
                      {[
                        ["Accuracy", `${result.game.swings ? Math.round((result.game.landed / result.game.swings) * 100) : 0}%`],
                        ["Best combo", result.game.bestCombo],
                        ["Your best", best],
                      ].map(([label, value]) => (
                        <div key={label} className="flex flex-col-reverse">
                          <dt className="text-[11px] text-muted">{label}</dt>
                          <dd className="text-lg tabular-nums">{value}</dd>
                        </div>
                      ))}
                    </dl>
                    <ul aria-label="Plushies you whacked" className="flex flex-wrap justify-center gap-1">
                      {KINDS.filter((k) => result.game.whacked[k] > 0).map((kind) => (
                        <li key={kind}>
                          <button
                            type="button"
                            onClick={() => onOpen(PLUSHIES[kind].file)}
                            title={`Read the file on ${PLUSHIES[kind].name}`}
                            aria-label={`${PLUSHIES[kind].name}, ${result.game.whacked[kind]} whacked. Read the file`}
                            className="plush-count"
                          >
                            <img src={pictures[kind]} alt="" className="w-10 h-10" />
                            <span>×{result.game.whacked[kind]}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                    <PlaceNews scores={top} score={result.game.score} />
                    {scores.enabled && <HighScoreBoard scores={top} className="lg:hidden" />}
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={start} className="game-button is-main">
                        Play again
                      </button>
                      <button type="button" onClick={onBack} className="game-button">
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
  );
}
