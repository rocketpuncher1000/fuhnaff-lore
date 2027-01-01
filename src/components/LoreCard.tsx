import { memo } from "react";
import { Heart, Paperclip, Play } from "lucide-react";
import { backdropFor } from "@/lib/backdrops";
import { isClassified, splitSecrets, type Clearance } from "@/lib/clearance";
import { fileNumber, stampFor, tilt } from "@/lib/stamps";
import type { LoreCardData, Rating } from "@/types/lore";
import FeedImage from "./FeedImage";
import { RedactedTerm } from "./Redacted";
import Stamp from "./Stamp";

const SECTION: Record<LoreCardData["category"], string> = {
  character: "Animatronic",
  place: "Location",
  movie: "Film",
  book: "Book",
  game: "Game",
};

type Props = {
  card: LoreCardData;
  saved: boolean;
  rating?: Rating;
  clearance: Clearance;
  eager?: boolean; // on screen straight away, so load the picture first
  onOpen: (id: string) => void;
  onToggleSaved: (id: string) => void;
};

// One manila folder in the drawer: a tab with the file number, a clipped
// evidence photo and a typed label.
export default memo(function LoreCard({ card, saved, rating, clearance, eager, onOpen, onToggleSaved }: Props) {
  const { id, name, image, shortDescription, category } = card;
  const classified = isClassified(card, clearance);
  const stamp = stampFor(card, rating);
  const label = classified ? "classified subject" : name;

  return (
    <div className="relative pt-4" style={{ rotate: `${tilt(id, 0.8)}deg` }}>
      <span aria-hidden="true" className="folder-card-tab">
        {SECTION[category]} · {fileNumber(id)}
      </span>
      <button
        type="button"
        onClick={() => onOpen(id)}
        aria-label={classified ? `Classified file ${fileNumber(id)}` : undefined}
        className="folder-card glitch-hover text-left cursor-pointer w-[150px] h-[230px] sm:w-[220px] sm:h-[340px] flex flex-col"
      >
        {/* evidence photo */}
        <div className="relative px-2.5 pt-3 sm:px-3.5 sm:pt-4 h-[56%] shrink-0">
          <div className="polaroid glitch-target h-full" style={{ rotate: `${tilt(id + "p", 2.2)}deg` }}>
            <div className="w-full h-full bg-ink flex items-center justify-center overflow-hidden">
              {classified ? (
                <span className="font-mono text-[10px] text-paper/80 uppercase tracking-widest">withheld</span>
              ) : (
                <FeedImage
                  key={image}
                  src={image}
                  alt=""
                  width={440}
                  className="p-1.5"
                  eager={eager}
                  backdrop={backdropFor(card)}
                />
              )}
            </div>
          </div>
          <Paperclip
            aria-hidden="true"
            className="absolute -top-1 left-5 sm:left-7 w-5 h-5 sm:w-6 sm:h-6 text-ink/60 -rotate-12"
          />
          {card.video && !classified && (
            <span className="absolute bottom-3 left-4 sm:left-5 flex items-center gap-1 bg-ink/85 text-paper font-mono text-[9px] uppercase px-1.5 py-0.5">
              <Play aria-hidden="true" className="w-2.5 h-2.5" fill="currentColor" /> Video
            </span>
          )}
          {stamp && <Stamp kind={stamp} className="absolute bottom-1 right-1 text-xs sm:text-base" tilt={-12} />}
        </div>

        {/* typed label */}
        <div className="flex flex-col flex-grow w-full px-2.5 sm:px-3.5 pt-2 pb-2.5 min-h-0">
          <h2 className="glitch-text-target typed-label font-display text-sm sm:text-lg leading-tight text-ink truncate">
            {classified ? <RedactedTerm text={name} /> : name}
          </h2>
          <p className="font-sans text-[11px] sm:text-[13px] text-ink-soft leading-snug line-clamp-3 sm:line-clamp-4 mt-1.5">
            {classified
              ? "Identity withheld. Archivist clearance reads this file."
              : splitSecrets(shortDescription, clearance).map((part, i) =>
                  part.secret ? <RedactedTerm key={i} text={part.text} /> : part.text
                )}
          </p>
          {rating && (
            <p className="mt-auto pt-1 font-mono text-[9px] uppercase tracking-widest text-ink-soft">
              Threat {rating.average.toFixed(1)}/5
            </p>
          )}
        </div>
      </button>
      <button
        type="button"
        onClick={() => onToggleSaved(id)}
        aria-pressed={saved}
        aria-label={`Pin ${label} to your desk`}
        title={saved ? "Pinned to your desk" : "Pin to your desk"}
        className={`absolute top-5 right-1 p-2 rounded-sm cursor-pointer transition-colors ${
          saved ? "text-stamp" : "text-ink/50 hover:text-ink"
        }`}
      >
        <Heart className="w-4 h-4" fill={saved ? "currentColor" : "none"} />
      </button>
    </div>
  );
});
