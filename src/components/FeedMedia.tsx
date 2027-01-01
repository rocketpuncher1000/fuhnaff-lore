import { useState } from "react";
import { backdropFor } from "@/lib/backdrops";
import { imageSources } from "@/lib/lore";
import type { LoreCardData } from "@/types/lore";
import FeedImage from "./FeedImage";

// The open card's photo: its video if it has one, otherwise (or if the video
// won't play) its picture. Give it a `key` when the card can change.
export default function FeedMedia({ card }: { card: LoreCardData }) {
  const [failed, setFailed] = useState(false);
  if (!card.video || failed) {
    return (
      <FeedImage
        src={card.image}
        alt={card.name}
        width={1000}
        previewWidth={440}
        className="p-3"
        eager
        backdrop={backdropFor(card)}
      />
    );
  }
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Muted and inline is what lets phones start it without a tap.
  return (
    <video
      src={card.video}
      poster={card.image && imageSources(card.image, 1000)[0]}
      aria-label={card.name}
      autoPlay={!still}
      muted
      loop
      playsInline
      controls
      preload="metadata"
      onError={() => setFailed(true)}
      className="w-full h-full object-contain"
    />
  );
}
