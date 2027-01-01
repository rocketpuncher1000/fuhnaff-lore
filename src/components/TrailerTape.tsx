import { useState } from "react";
import { Play } from "lucide-react";
import type { LoreCardData } from "@/types/lore";

// A YouTube video on its own small monitor. YouTube isn't contacted until the
// reader presses play, which also lets it start with sound.
export default function TrailerTape({ trailer }: { trailer: NonNullable<LoreCardData["trailer"]> }) {
  const [playing, setPlaying] = useState(false);
  return (
    <section aria-label="Footage" className="mt-2">
      <h2 className="font-mono text-[10px] uppercase tracking-[0.25em] text-ink-soft mb-2">Recovered footage</h2>
      <div className="aspect-video w-full bg-ink rounded-[6px] overflow-hidden">
        {playing ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${trailer.id}?autoplay=1&playsinline=1&rel=0`}
            title={`${trailer.title} (YouTube)`}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            // YouTube refuses to play when it isn't told which site is asking.
            referrerPolicy="strict-origin-when-cross-origin"
            className="w-full h-full border-0"
          />
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            className="crt-panel w-full h-full flex flex-col items-center justify-center gap-3 cursor-pointer"
          >
            <span className="flex items-center justify-center w-14 h-14 rounded-full border-2 border-crt">
              <Play aria-hidden="true" className="w-6 h-6 ml-1" fill="currentColor" />
            </span>
            <span className="font-mono text-sm text-center">
              <span className="sr-only">Play video: </span>
              {trailer.title}
            </span>
          </button>
        )}
      </div>
      <p className="font-mono text-[11px] text-ink-soft mt-2">
        Video by {trailer.channel}.{" "}
        <a
          href={`https://www.youtube.com/watch?v=${trailer.id}`}
          target="_blank"
          rel="noreferrer"
          className="underline hover:text-ink"
        >
          Watch on YouTube
        </a>
      </p>
    </section>
  );
}
