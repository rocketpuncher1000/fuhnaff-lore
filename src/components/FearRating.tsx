import { useState } from "react";
import { Skull } from "lucide-react";
import type { Rating } from "@/types/lore";

type Props = { rating?: Rating; mine?: number; onRate: (value: number) => Promise<boolean> };

export default function FearRating({ rating, mine = 0, onRate }: Props) {
  const [status, setStatus] = useState<"idle" | "saving" | "failed">("idle");

  async function choose(value: number) {
    setStatus("saving");
    setStatus((await onRate(value)) ? "idle" : "failed");
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className="font-mono text-[10px] text-ink-soft tracking-widest uppercase">Fear level</span>
      <div className="flex">
        {[1, 2, 3, 4, 5].map((value) => (
          <button
            key={value}
            type="button"
            disabled={status === "saving"}
            onClick={() => choose(value)}
            aria-pressed={mine === value}
            aria-label={`Rate ${value} out of 5`}
            className={`p-1 cursor-pointer transition-colors ${
              value <= mine ? "text-stamp" : "text-ink/45 hover:text-ink"
            }`}
          >
            <Skull className="w-5 h-5" />
          </button>
        ))}
      </div>
      <span className="font-mono text-xs text-ink-soft" aria-live="polite">
        {status === "failed"
          ? "Couldn't save your rating. Try again."
          : rating
            ? `${rating.average.toFixed(1)} from ${rating.votes} ${rating.votes === 1 ? "rating" : "ratings"}`
            : "No ratings yet"}
      </span>
    </div>
  );
}
