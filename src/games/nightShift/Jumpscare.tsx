import { useEffect, useRef } from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { sounds } from "../sound";
import { SCARE_SECONDS, createTallow } from "./tallow";

// `dark` ms of nothing, then Old Tallow. Without 3D graphics it just ends.
export default function Jumpscare({ dark, onDone }: { dark: number; onDone: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const calm = useMediaQuery("(prefers-reduced-motion: reduce)");

  useEffect(() => {
    const canvas = canvasRef.current!;
    let tallow: ReturnType<typeof createTallow>;
    try {
      tallow = createTallow(canvas, { calm });
    } catch (err) {
      console.warn("No 3D here:", err);
      const id = setTimeout(onDone, dark);
      return () => clearTimeout(id);
    }
    const fit = () => tallow.resize(window.innerWidth, window.innerHeight);
    fit();
    window.addEventListener("resize", fit);
    tallow.render(tallow.lungeAt + 0.3); // gets the graphics chip ready, unseen
    tallow.render(0);
    const begin = performance.now() + dark;
    let frame = 0;
    let [hummed, screamed] = [false, false];
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const t = (now - begin) / 1000;
      if (t < 0) return;
      if (!hummed) {
        sounds.dread();
        hummed = true;
      }
      if (!screamed && t >= tallow.lungeAt) {
        sounds.jumpscare();
        navigator.vibrate?.([300, 40, 500]);
        screamed = true;
      }
      if (t >= SCARE_SECONDS) onDone();
      else tallow.render(t);
    };
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", fit);
      tallow.dispose();
    };
  }, [calm, dark, onDone]);

  return (
    <div aria-hidden="true" className="jumpscare" onClick={onDone}>
      <canvas ref={canvasRef} className="w-full h-full" />
    </div>
  );
}
