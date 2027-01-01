import { useCallback, useState } from "react";
import { imageSources } from "@/lib/lore";

type Props = {
  src?: string;
  alt: string;
  width: number;
  className?: string;
  eager?: boolean;
  // Shows this narrower copy, which the grid has usually downloaded already,
  // until the full one arrives.
  previewWidth?: number;
  backdrop?: string; // class from backdropFor(), shown only behind cut-outs
};

// True when a good part of the picture is see-through. Read from a tiny copy,
// so it costs next to nothing. Pictures from another site can't be read, and
// count as solid.
function isCutOut(img: HTMLImageElement): boolean {
  const size = 24;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return false;
    context.drawImage(img, 0, 0, size, size);
    const { data } = context.getImageData(0, 0, size, size);
    let clear = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] < 40) clear++;
    return clear > size * size * 0.08;
  } catch {
    return false;
  }
}

// Tries each source from imageSources in turn (Vercel's cached copy, Fandom's
// resized copy, the original), then shows "no signal".
// Give it a `key` when the picture can change.
export default function FeedImage({ src, alt, width, className = "", eager = false, previewWidth, backdrop }: Props) {
  const [attempt, setAttempt] = useState(0);
  const [kind, setKind] = useState<"unknown" | "solid" | "cut-out">("unknown");
  const [loaded, setLoaded] = useState(false);
  const inspect = useCallback(
    (img: HTMLImageElement) => setKind(backdrop && isCutOut(img) ? "cut-out" : "solid"),
    [backdrop]
  );
  const sources = src ? imageSources(src, width) : [];
  if (attempt >= sources.length) {
    return <span className="font-mono text-muted text-[10px] uppercase tracking-wide">no signal</span>;
  }
  return (
    <span
      className={`relative block w-full h-full overflow-hidden ${kind === "unknown" ? "developing" : ""} ${
        kind === "cut-out" ? `backdrop ${backdrop}` : ""
      }`}
    >
      {previewWidth && !loaded && src && (
        <img
          src={imageSources(src, previewWidth)[0]}
          alt=""
          onLoad={(e) => inspect(e.currentTarget)}
          className={`absolute inset-0 w-full h-full object-contain ${kind === "unknown" ? "opacity-0" : ""} ${className}`}
        />
      )}
      <img
        src={sources[attempt]}
        alt={alt}
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : "auto"}
        decoding="async"
        onLoad={(e) => {
          inspect(e.currentTarget);
          setLoaded(true);
        }}
        onError={() => setAttempt((n) => n + 1)}
        className={`relative w-full h-full object-contain ${loaded ? "" : "opacity-0"} ${className}`}
      />
    </span>
  );
}
