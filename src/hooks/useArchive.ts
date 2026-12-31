import { createContext, useContext } from "react";
import type { Clearance } from "@/lib/clearance";
import type { Rating } from "@/types/lore";

// What deep components (tooltips, redactions) need without threading props
// through every card.
export type Archive = {
  clearance: Clearance;
  setClearance: (level: Clearance) => void;
  ratings: Record<string, Rating>;
};

export const ArchiveContext = createContext<Archive>({
  clearance: 0,
  setClearance: () => {},
  ratings: {},
});

export const useArchive = () => useContext(ArchiveContext);
