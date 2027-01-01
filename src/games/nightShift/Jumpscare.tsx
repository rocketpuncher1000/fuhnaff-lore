import { useEffect, useRef } from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { sounds } from "../sound";
import { buildBurlap } from "./burlap";
import { buildMerrily } from "./merrily";
import { SCARE_SECONDS, createScare } from "./scare";
import { buildTallow } from "./tallow";

const WHO = { burlap: buildBurlap, merrily: buildMerrily, tallow: buildTallow };
export type Who = keyof typeof WHO;
type Props = { who: Who; play: boolean; onDone: () => void };

// Built out of sight when a night starts, so `play` shows it with no wait.
// Without 3D graphics it just ends.
export default function Jumpscare({ who, play, onDone }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scareRef = useRef<ReturnType<typeof createScare> | null>(null);
  const shownAt = useRef(0);
  const calm = useMediaQuery("(prefers-reduced-motion: reduce)");

  useEffect(() => {
    try {
      const scare = createScare(canvasRef.current!, WHO[who], { calm });
      const fit = () => scare.resize(window.innerWidth, window.innerHeight);
      fit();
      scare.render(0.4); // gets the graphics chip ready, unseen
      window.addEventListener("resize", fit);
      scareRef.current = scare;
      return () => {
        window.removeEventListener("resize", fit);
        scareRef.current = null;
        scare.dispose();
      };
    } catch (err) {
      console.warn("No 3D here:", err);
    }
  }, [who, calm]);

  useEffect(() => {
    if (!play) return;
    if (!scareRef.current) {
      onDone();
      return;
    }
    sounds.jumpscare();
    navigator.vibrate?.([300, 40, 500]);
    const begin = (shownAt.current = performance.now());
    let frame = 0;
    const loop = () => {
      const t = (performance.now() - begin) / 1000;
      if (t >= SCARE_SECONDS) return onDone();
      scareRef.current?.render(t);
      frame = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(frame);
  }, [play, onDone]);

  // A tap skips it, but not the second half of a double tap on an answer.
  const skip = () => performance.now() - shownAt.current > 400 && onDone();

  return (
    <div aria-hidden="true" className={`jumpscare ${play ? "" : "invisible"}`} onClick={skip}>
      <canvas ref={canvasRef} className="w-full h-full" />
    </div>
  );
}
