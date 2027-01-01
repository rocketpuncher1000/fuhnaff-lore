import type { Clearance } from "@/lib/clearance";
import type { LoreCardData, Rating } from "@/types/lore";
import LoreCard from "./LoreCard";

type CardGridProps = {
  cards: LoreCardData[] | null; // null while loading
  savedIds: Set<string>;
  ratings: Record<string, Rating>;
  clearance: Clearance;
  emptyMessage: string;
  onOpen: (id: string) => void;
  onToggleSaved: (id: string) => void;
};

export default function CardGrid({ cards, savedIds, ratings, clearance, emptyMessage, onOpen, onToggleSaved }: CardGridProps) {
  if (cards?.length === 0) {
    return (
      <div className="flex justify-center px-6 py-20">
        <p className="sticky-note font-hand text-xl max-w-xs text-center" style={{ rotate: "-2deg" }}>
          {emptyMessage}
        </p>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center" aria-busy={!cards}>
      <div className="w-full grid grid-cols-[repeat(auto-fill,150px)] sm:grid-cols-[repeat(auto-fill,220px)] gap-x-4 gap-y-6 px-3 py-4 sm:px-6 justify-center">
        {cards
          ? cards.map((card, i) => (
              <LoreCard
                key={card.id}
                card={card}
                saved={savedIds.has(card.id)}
                rating={ratings[card.id]}
                clearance={clearance}
                eager={i < 6}
                onOpen={onOpen}
                onToggleSaved={onToggleSaved}
              />
            ))
          : Array.from({ length: 10 }, (_, i) => (
              <div
                key={i}
                className="mt-4 w-[150px] h-[230px] sm:w-[220px] sm:h-[340px] folder-card opacity-40 animate-pulse"
              />
            ))}
      </div>
    </div>
  );
}
