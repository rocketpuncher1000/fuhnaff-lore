import type { LoreCardData, Rating } from "@/types/lore";
import LoreCard from "./LoreCard";

type CardGridProps = {
  cards: LoreCardData[] | null; // null while loading
  savedIds: Set<string>;
  ratings: Record<string, Rating>;
  emptyMessage: string;
  onOpen: (id: string) => void;
  onToggleSaved: (id: string) => void;
};

export default function CardGrid({ cards, savedIds, ratings, emptyMessage, onOpen, onToggleSaved }: CardGridProps) {
  if (cards?.length === 0) {
    return <p className="font-mono text-sm text-muted text-center px-6 py-24">{emptyMessage}</p>;
  }
  return (
    <div className="flex flex-col items-center" aria-busy={!cards}>
      <div className="w-fit grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 px-4 py-6 sm:p-10 justify-center">
        {cards
          ? cards.map((card) => (
              <LoreCard
                key={card.id}
                card={card}
                saved={savedIds.has(card.id)}
                rating={ratings[card.id]}
                onOpen={onOpen}
                onToggleSaved={onToggleSaved}
              />
            ))
          : Array.from({ length: 10 }, (_, i) => (
              <div
                key={i}
                className="w-[150px] h-[230px] sm:w-[220px] sm:h-[340px] bg-panel border border-hairline rounded-sm animate-pulse"
              />
            ))}
      </div>
    </div>
  );
}
