import { useCallback, useEffect, useRef, useState } from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useStored } from "@/hooks/useStored";
import type { GameId } from "../../../lib/games.mjs";
import { sounds, unlock } from "../sound";
import type { Scores } from "../useScores";

// What the scoreboard shows. It lives outside React's state, so a number that
// changes many times a second redraws only the scoreboard.
export type Readout = { get: () => string; set: (text: string) => void; subscribe: (heard: () => void) => () => void };
function createReadout(text: string): Readout {
  const heard = new Set<() => void>();
  return {
    get: () => text,
    set(next) {
      if (next === text) return;
      text = next;
      heard.forEach((tell) => tell());
    },
    subscribe(tell) {
      heard.add(tell);
      return () => heard.delete(tell);
    },
  };
}

export type Phase = "ready" | "playing" | "paused" | "ending" | "done";

export type ArcadeScene<G> = {
  resize: (width: number, height: number) => void;
  soften: () => void; // draw fewer pixels
  render: (game: G, dt: number, phase: Phase) => void;
  dispose: () => void;
};

// What a game brings. Keep it outside the component, so it never changes.
export type Cabinet<G extends { over: boolean }, S extends ArcadeScene<G>> = {
  id: GameId;
  bestKey: string; // where the browser keeps the best score
  newGame: () => G;
  createScene: (canvas: HTMLCanvasElement, options: { calm: boolean }) => S;
  // Moves the game on, and shows and sounds what happened.
  advance: (game: G, dt: number, scene: S) => void;
  score: (game: G) => number;
  readout: (game: G) => string; // what the scoreboard shows, as one string
};

// The parts every 3D game shares: the drawing loop, start, pause, the end of a
// round, and keeping the best score.
export function useArcade<G extends { over: boolean }, S extends ArcadeScene<G>>(
  cabinet: Cabinet<G, S>,
  { active, report }: { active: boolean; report: Scores["report"] }
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<S | null>(null);
  const [firstGame] = useState(cabinet.newGame);
  const gameRef = useRef(firstGame);
  const phaseRef = useRef<Phase>("ready");
  const [phase, setPhase] = useState<Phase>("ready");
  const [broken, setBroken] = useState(false);
  const [readout] = useState(() => createReadout(cabinet.readout(firstGame)));
  const [result, setResult] = useState<{ game: G; record: boolean } | null>(null);
  const [best, setBest] = useStored(cabinet.bestKey, 0);
  const bestRef = useRef(best);
  const calm = useMediaQuery("(prefers-reduced-motion: reduce)");

  const go = useCallback((next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const start = useCallback(() => {
    unlock();
    gameRef.current = cabinet.newGame();
    readout.set(cabinet.readout(gameRef.current));
    setResult(null);
    go("playing");
  }, [cabinet, go, readout]);
  const pause = useCallback(() => phaseRef.current === "playing" && go("paused"), [go]);
  const resume = useCallback(() => phaseRef.current === "paused" && go("playing"), [go]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    let scene: S;
    try {
      scene = cabinet.createScene(canvas, { calm });
    } catch (err) {
      console.warn("No 3D here:", err);
      setBroken(true);
      return;
    }
    sceneRef.current = scene;
    const box = canvas.parentElement!;
    const watcher = new ResizeObserver(() => scene.resize(box.clientWidth, box.clientHeight));
    watcher.observe(box);
    scene.resize(box.clientWidth, box.clientHeight);

    let frame = 0;
    let last = performance.now();
    let pace = 16; // ms a frame, averaged
    let settled = 0;
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const current = phaseRef.current;
      const busy = current === "playing" || current === "ending";
      // Half the frames will do when nobody is playing.
      // On a 120 Hz screen an even 60 looks smoother than an uneven 120.
      if (now - last < (busy ? 10 : 30)) return;
      if (busy) {
        pace += (now - last - pace) * 0.05;
        if (++settled > 60 && pace > 26) {
          scene.soften();
          settled = 0;
        }
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const game = gameRef.current;
      if (current === "playing") {
        cabinet.advance(game, dt, scene);
        readout.set(cabinet.readout(game));
        if (game.over) go("ending");
      }
      scene.render(game, current === "paused" ? 0 : dt, current);
    };
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      watcher.disconnect();
      scene.dispose();
      sceneRef.current = null;
    };
  }, [cabinet, calm, go, readout]);

  // A moment to see what went wrong, then the score.
  useEffect(() => {
    if (phase !== "ending") return;
    const id = setTimeout(() => {
      const game = gameRef.current;
      const score = cabinet.score(game);
      const record = score > bestRef.current;
      if (record) {
        bestRef.current = score;
        setBest(score);
        report(cabinet.id, score);
        sounds.win();
      }
      setResult({ game, record });
      go("done");
    }, 1300);
    return () => clearTimeout(id);
  }, [phase, cabinet, go, report, setBest]);

  // Looking away stops the game: another tab, or an opened file.
  useEffect(() => {
    if (!active) pause();
    const onHide = () => document.hidden && pause();
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [active, pause]);

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || (e.key !== "Escape" && e.key.toLowerCase() !== "p")) return;
      if (phaseRef.current === "paused") resume();
      else pause();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, pause, resume]);

  return { canvasRef, sceneRef, gameRef, phaseRef, phase, broken, readout, result, best, start, pause, resume };
}
