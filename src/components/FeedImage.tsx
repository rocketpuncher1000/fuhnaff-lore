import { useState } from "react";
import { resizedImage } from "@/lib/lore";

type Props = { src?: string; alt: string; width: number; className?: string; eager?: boolean };

// Resized image, then the original if the resizer refuses, then "no signal".
// Give it a `key` when the picture can change.
export default function FeedImage({ src, alt, width, className = "", eager = false }: Props) {
  const [attempt, setAttempt] = useState(0);
  if (!src || attempt > 1) {
    return <span className="font-mono text-muted text-[10px] uppercase tracking-wide">no signal</span>;
  }
  return (
    <img
      src={attempt === 0 ? resizedImage(src, width) : src}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      onError={() => setAttempt((n) => n + 1)}
      className={`w-full h-full object-contain ${className}`}
    />
  );
}
