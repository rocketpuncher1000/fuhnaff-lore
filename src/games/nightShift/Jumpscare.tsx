import { useEffect, useRef } from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { sounds } from "../sound";
import { createScare } from "./scare";
import { SCENES, type SceneId } from "./scenes";

const STILL_SECONDS = 1.75; // with reduced motion, each scene is one picture

type Props = { scenes: SceneId[]; play: SceneId | "all" | null; onDone: () => void };

// Built out of sight when a night starts, so `play` shows a scene with no wait.
// "all" plays every scene in order. Without 3D graphics it just ends.
export default function Jumpscare({ scenes, play, onDone }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scareRef = useRef<ReturnType<typeof createScare> | null>(null);
  const shownAt = useRef(0);
  const calm = useMediaQuery("(prefers-reduced-motion: reduce)");

  useEffect(() => {
    try {
      const scare = createScare(canvasRef.current!, scenes.map((id) => SCENES[id].who), { calm });
      const fit = () => scare.resize(window.innerWidth, window.innerHeight);
      fit();
      // Builds one piece each time the browser has a moment.
      let idle = 0;
      let over = false;
      const work = async () => {
        if ((await scare.build()) && !over) idle = window.setTimeout(work, 60);
      };
      idle = window.setTimeout(work, 60);
      window.addEventListener("resize", fit);
      scareRef.current = scare;
      return () => {
        over = true;
        clearTimeout(idle);
        window.removeEventListener("resize", fit);
        scareRef.current = null;
        scare.dispose();
      };
    } catch (err) {
      console.warn("No 3D here:", err);
    }
  }, [scenes, calm]);

  useEffect(() => {
    if (!play) return;
    if (!scareRef.current) {
      onDone();
      return;
    }
    scareRef.current.finish(); // whatever isn't built yet
    const queue = play === "all" ? [...scenes] : [play];
    shownAt.current = performance.now();
    let frame = 0;
    let buzz = 0;
    let hush = () => {};
    const next = () => {
      const id = queue.shift();
      if (!id) return onDone();
      const { hit, seconds } = SCENES[id];
      // A still picture has no build-up, so it gets a sound without one.
      hush = sounds.scare(calm && id === "lights-out" ? "one-eye" : id);
      buzz = window.setTimeout(() => navigator.vibrate?.([300, 40, 500]), calm ? 0 : hit * 1000);
      const begin = performance.now();
      const loop = () => {
        const t = (performance.now() - begin) / 1000;
        if (t >= (calm ? STILL_SECONDS : seconds)) {
          hush();
          return next();
        }
        scareRef.current?.render(id, t);
        frame = requestAnimationFrame(loop);
      };
      loop();
    };
    next();
    const onKeyDown = (e: KeyboardEvent) => e.key === "Escape" && onDone();
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(buzz);
      hush();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [scenes, play, calm, onDone]);

  // A tap skips it, but not the second half of a double tap on an answer.
  const skip = () => performance.now() - shownAt.current > 400 && onDone();

  return (
    <div aria-hidden="true" className={`jumpscare ${play ? "" : "invisible"}`} onClick={skip}>
      <canvas ref={canvasRef} className="w-full h-full" />
    </div>
  );
}
