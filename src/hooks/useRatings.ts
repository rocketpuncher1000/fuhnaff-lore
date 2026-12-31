import { useCallback, useEffect, useState } from "react";
import type { Rating } from "@/types/lore";
import { useStored } from "./useStored";

export function useRatings() {
  const [enabled, setEnabled] = useState(false);
  const [ratings, setRatings] = useState<Record<string, Rating>>({});
  const [mine, setMine] = useStored<Record<string, number>>("myRatings", {});

  useEffect(() => {
    fetch("/api/ratings")
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((data: { enabled: boolean; ratings: Record<string, Rating> }) => {
        setEnabled(data.enabled);
        setRatings(data.ratings);
      })
      .catch(() => setEnabled(false)); // no API or no database: hide ratings
  }, []);

  // Resolves to false when the vote wasn't saved.
  const rate = useCallback(
    async (id: string, rating: number) => {
      try {
        const res = await fetch("/api/ratings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, rating }),
        });
        if (!res.ok) return false;
        const totals = (await res.json()) as Rating;
        setRatings((all) => ({ ...all, [id]: totals }));
        setMine((all) => ({ ...all, [id]: rating }));
        return true;
      } catch {
        return false;
      }
    },
    [setMine]
  );

  return { enabled, ratings, mine, rate };
}
