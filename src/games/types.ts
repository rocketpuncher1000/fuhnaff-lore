import type { Scores } from "./useScores";

export type GameProps = {
  active: boolean; // false while a file is open on top of the game
  scores: Scores;
  onBack: () => void;
  onOpen: (id: string) => void; // opens a file from the archive
};
