import { useEffect } from "react";
import { useStored } from "@/hooks/useStored";
import { setMuted } from "./sound";

// The sound switch, remembered for every game.
export function useSound() {
  const [muted, setStored] = useStored("gamesMuted", false);
  useEffect(() => setMuted(muted), [muted]);
  return [muted, setStored] as const;
}
