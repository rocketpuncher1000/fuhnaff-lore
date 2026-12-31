import { useState } from "react";
import { imageSources } from "@/lib/lore";

type Props = { src?: string; alt: string; width: number; className?: string; eager?: boolean };

// Tries each source from imageSources in turn (Vercel's cached copy, Fandom's
// resized copy, the original), then shows "no signal".
// Give it a `key` when the picture can change.
export default function FeedImage({ src, alt, width, className = "", eager = false }: Props) {
  const [attempt, setAttempt] = useState(0);
  const sources = src ? imageSources(src, width) : [];
  if (attempt >= sources.length) {
    return <span className="font-mono text-muted text-[10px] uppercase tracking-wide">no signal</span>;
  }
  return (
    <img
      src={sources[attempt]}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : "auto"}
      decoding="async"
      onError={() => setAttempt((n) => n + 1)}
      className={`w-full h-full object-contain ${className}`}
    />
  );
}
