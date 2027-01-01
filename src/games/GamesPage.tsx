import { lazy, Suspense, type CSSProperties, type ReactNode } from "react";
import FeedImage from "@/components/FeedImage";
import { useStored } from "@/hooks/useStored";
import type { LoreCardData } from "@/types/lore";
import type { GameId } from "../../lib/games.mjs";
import plushies from "./whack/plushies.webp";
import LedText from "./LedText";
import NightShift from "./nightShift/NightShift";
import { bestShift, type Progress } from "./nightShift/rules";
import { useScores, type Score, type Scores } from "./useScores";

// Brings Three.js with it, so it's only downloaded when someone plays.
const WhackAPlush = lazy(() => import("./whack/WhackAPlush"));

type Props = {
  play: string; // "all" for the arcade, or a GameId
  active: boolean;
  cards: LoreCardData[];
  onPlay: (game: string) => void;
  onBack: () => void;
  onOpen: (id: string) => void;
};

type CabinetProps = {
  title: string;
  color: string;
  blurb: string;
  best: number;
  leader?: Score; // the top score on the board
  onPlay: () => void;
  onPeek?: () => void;
  children: ReactNode; // what's on the screen
};

function Cabinet({ title, color, blurb, best, leader, onPlay, onPeek, children }: CabinetProps) {
  return (
    <button type="button" onClick={onPlay} onPointerEnter={onPeek} onFocus={onPeek} className="cabinet" style={{ "--cabinet": color } as CSSProperties}>
      <span className="cabinet-marquee">{title}</span>
      <span className="cabinet-screen">{children}</span>
      <span className="cabinet-deck">
        <span className="block text-left text-sm leading-snug">{blurb}</span>
        <span className="led-board mt-3 flex justify-between gap-3">
          <span>
            <span className="led-board-label block">Your best</span>
            <LedText text={String(best).padStart(5, "0")} className="h-5 mt-1.5 text-led" />
          </span>
          {leader && (
            <span className="text-right">
              <span className="led-board-label block">{leader.mine ? "Top score, yours" : "Top score"}</span>
              <LedText text={String(leader.score).padStart(5, "0")} className="h-5 mt-1.5 text-amber" />
            </span>
          )}
        </span>
        <span aria-hidden="true" className="game-start mt-3">
          Play
        </span>
      </span>
    </button>
  );
}

type ArcadeProps = Pick<Props, "cards" | "onPlay"> & { scores: Scores };

// Mounted afresh on each way back from a game, so it reads the new bests.
function Arcade({ cards, onPlay, scores }: ArcadeProps) {
  const [whackBest] = useStored("whackBest", 0);
  const [night] = useStored<Progress>("nightShift", { unlocked: 1, best: {} });

  const face = cards.find((c) => c.id === "character/bonnie-the-rabbit");
  return (
    <div className="px-4 sm:px-7 py-4 sm:py-6">
      <h1 className="font-display text-2xl text-parchment">Minigames</h1>
      <p className="mt-1 text-muted">Pick a cabinet.</p>
      <div className="mt-5 grid gap-6 sm:grid-cols-2 max-w-3xl">
        <Cabinet
          title="Whack-a-Plush"
          color="#4a2380"
          blurb="Plushies pop up, you whack them. Don't hit Balloon Boy."
          best={whackBest}
          leader={scores.top["whack-a-plush"]?.[0]}
          onPlay={() => onPlay("whack-a-plush")}
          onPeek={() => void import("./whack/WhackAPlush")}
        >
          <img src={plushies} alt="" className="w-full h-full object-cover" />
        </Cabinet>
        <Cabinet
          title="Night Shift"
          color="#7a1f1c"
          blurb="Name who's on camera before the power runs out. Five nights."
          best={bestShift(night)}
          leader={scores.top["night-shift"]?.[0]}
          onPlay={() => onPlay("night-shift")}
        >
          <span className="relative block w-full h-full viewfinder bg-void" style={{ filter: "grayscale(1) contrast(1.1)" }}>
            {face && <FeedImage src={face.image} alt="" width={440} backdrop="backdrop-pizzeria" eager />}
          </span>
        </Cabinet>
      </div>
    </div>
  );
}

// A game's best score on this device.
function localBest(game: GameId): number {
  const read = (key: string) => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? "null");
    } catch {
      return null;
    }
  };
  return (game === "whack-a-plush" ? read("whackBest") : bestShift(read("nightShift"))) || 0;
}

export default function GamesPage({ play, active, cards, onPlay, onBack, onOpen }: Props) {
  const scores = useScores(localBest);
  const shared = { active, scores, onBack, onOpen };
  if (play === ("night-shift" satisfies GameId)) return <NightShift {...shared} cards={cards} />;
  if (play === ("whack-a-plush" satisfies GameId)) {
    return (
      <Suspense fallback={<p className="p-10 text-center font-mono text-xs text-muted uppercase">Plugging in the cabinet…</p>}>
        <WhackAPlush {...shared} />
      </Suspense>
    );
  }
  return <Arcade cards={cards} onPlay={onPlay} scores={scores} />;
}
