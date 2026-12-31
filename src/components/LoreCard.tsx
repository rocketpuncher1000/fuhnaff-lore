import { memo } from "react";
import { Heart } from "lucide-react";
import type { LoreCardData, Rating } from "@/types/lore";
import FeedImage from "./FeedImage";

type Props = {
  card: LoreCardData;
  saved: boolean;
  rating?: Rating;
  onOpen: (id: string) => void;
  onToggleSaved: (id: string) => void;
};

export default memo(function LoreCard({ card, saved, rating, onOpen, onToggleSaved }: Props) {
  const { id, name, image, shortDescription, category } = card;
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => onOpen(id)}
        className="glitch-hover text-left cursor-pointer w-[150px] h-[230px] sm:w-[220px] sm:h-[340px] bg-panel rounded-sm overflow-hidden border border-hairline hover:border-marquee-dim focus-visible:outline-2 focus-visible:outline-marquee transition-colors flex flex-col"
      >
        {/* Image Section */}
        <div className="glitch-target relative viewfinder w-full h-[55%] bg-panel-raised flex items-center justify-center overflow-hidden shrink-0">
          <FeedImage key={image} src={image} alt="" width={440} className="p-2" />
        </div>

        {/* Info Section */}
        <div className="flex flex-col flex-grow w-full px-3 py-2.5 justify-between min-h-0">
          <div>
            <p className="font-mono text-[9px] text-marquee tracking-widest uppercase flex justify-between">
              {category}
              {rating && <span aria-label={`Fear level ${rating.average} of 5`}>☠ {rating.average.toFixed(1)}</span>}
            </p>
            <h2 className="glitch-text-target font-display text-lg sm:text-xl leading-tight text-parchment truncate mt-0.5">
              {name}
            </h2>
          </div>
          <p className="font-sans text-xs sm:text-sm text-muted line-clamp-2 sm:line-clamp-3 mt-1">{shortDescription}</p>
        </div>
      </button>
      <button
        type="button"
        onClick={() => onToggleSaved(id)}
        aria-pressed={saved}
        aria-label={`Save ${name}`}
        className={`absolute top-1.5 right-1.5 p-2 rounded-sm cursor-pointer transition-colors ${
          saved ? "text-signal" : "text-muted hover:text-parchment"
        }`}
      >
        <Heart className="w-4 h-4" fill={saved ? "currentColor" : "none"} />
      </button>
    </div>
  );
});
