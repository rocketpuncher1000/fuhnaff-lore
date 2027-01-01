import { lazy, Suspense, type ComponentType, type CSSProperties, type ReactNode } from "react";
import FeedImage from "@/components/FeedImage";
import { useStored } from "@/hooks/useStored";
import type { LoreCardData } from "@/types/lore";
import type { GameId } from "../../lib/games.mjs";
import foxyRunning from "./run/foxy.webp";
import pizzaTower from "./tower/tower.webp";
import plushies from "./whack/plushies.webp";
import LedText from "./LedText";
import NightShift from "./nightShift/NightShift";
import { bestShift, type Progress } from "./nightShift/rules";
import type { GameProps } from "./types";
import { useScores, type Score, type Scores } from "./useScores";

// These bring Three.js with them, so they're only downloaded when someone plays.
const loadWhack = () => import("./whack/WhackAPlush");
const loadTower = () => import("./tower/PizzaBoxTower");
const loadRun = () => import("./run/RunFoxyRun");
const CABINETS_3D: Record<string, ReturnType<typeof lazy<ComponentType<GameProps>>>> = {
  "whack-a-plush": lazy(loadWhack),
  "pizza-box-tower": lazy(loadTower),
  "run-foxy-run": lazy(loadRun),
};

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
  const [towerBest] = useStored("towerBest", 0);
  const [foxyBest] = useStored("foxyBest", 0);
  const [night] = useStored<Progress>("nightShift", { unlocked: 1, best: {} });

  const face = cards.find((c) => c.id === "character/bonnie-the-rabbit");
  return (
    <div className="px-4 sm:px-7 py-4 sm:py-6">
      <h1 className="font-display text-2xl text-parchment">Minigames</h1>
      <p className="mt-1 text-muted">Pick a cabinet.</p>
      <div className="mt-5 grid gap-6 sm:grid-cols-2 xl:grid-cols-4 max-w-3xl xl:max-w-none">
        <Cabinet
          title="Whack-a-Plush"
          color="#4a2380"
          blurb="Plushies pop up, you whack them. Don't hit Balloon Boy."
          best={whackBest}
          leader={scores.top["whack-a-plush"]?.[0]}
          onPlay={() => onPlay("whack-a-plush")}
          onPeek={() => void loadWhack()}
        >
          <img src={plushies} alt="" className="w-full h-full object-cover" />
        </Cabinet>
        <Cabinet
          title="Run, Foxy, Run!"
          color="#a8431b"
          blurb="Jump and duck down the halls. Foxy only gets faster."
          best={foxyBest}
          leader={scores.top["run-foxy-run"]?.[0]}
          onPlay={() => onPlay("run-foxy-run")}
          onPeek={() => void loadRun()}
        >
          <img src={foxyRunning} alt="" className="w-full h-full object-cover" />
        </Cabinet>
        <Cabinet
          title="Pizza Box Tower"
          color="#1f6a5c"
          blurb="Drop each box in line with the last, or lose the edge."
          best={towerBest}
          leader={scores.top["pizza-box-tower"]?.[0]}
          onPlay={() => onPlay("pizza-box-tower")}
          onPeek={() => void loadTower()}
        >
          <img src={pizzaTower} alt="" className="w-full h-full object-cover" />
        </Cabinet>
        <Cabinet
          title="Night Shift"
          color="#7a1f1c"
          blurb="Name who's on camera before the power runs out. Five nights, with jumpscares."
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

const BEST_KEYS = { "whack-a-plush": "whackBest", "pizza-box-tower": "towerBest", "run-foxy-run": "foxyBest" };

// A game's best score on this device.
function localBest(game: GameId): number {
  const read = (key: string) => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? "null");
    } catch {
      return null;
    }
  };
  return (game === "night-shift" ? bestShift(read("nightShift")) : read(BEST_KEYS[game])) || 0;
}

export default function GamesPage({ play, active, cards, onPlay, onBack, onOpen }: Props) {
  const scores = useScores(localBest);
  const shared = { active, scores, onBack, onOpen };
  if (play === ("night-shift" satisfies GameId)) return <NightShift {...shared} cards={cards} />;
  const Game3D = CABINETS_3D[play];
  if (Game3D) {
    return (
      <Suspense fallback={<p className="p-10 text-center font-mono text-xs text-muted uppercase">Plugging in the cabinet…</p>}>
        <Game3D {...shared} />
      </Suspense>
    );
  }
  return <Arcade cards={cards} onPlay={onPlay} scores={scores} />;
}
