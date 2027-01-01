import { ArrowLeft, Volume2, VolumeX } from "lucide-react";
import type { ReactNode } from "react";

type Props = { title: string; onBack: () => void; muted: boolean; onMuted: (value: boolean) => void; children?: ReactNode };

// The strip above a game: the way back, its name, and the sound switch.
export default function GameBar({ title, onBack, muted, onMuted, children }: Props) {
  return (
    <div className="shrink-0 flex items-center gap-1 px-1.5 sm:px-4 h-12 border-b border-hairline bg-panel">
      <button type="button" onClick={onBack} aria-label="Back to minigames" title="Back to minigames" className="panel-toggle">
        <ArrowLeft className="w-5 h-5" />
      </button>
      <h1 className="font-display text-lg text-parchment truncate">{title}</h1>
      <div className="ml-auto flex items-center gap-1">
        {children}
        <button
          type="button"
          onClick={() => onMuted(!muted)}
          aria-pressed={muted}
          aria-label="Mute sounds"
          title={muted ? "Turn sounds on" : "Mute sounds"}
          className="panel-toggle"
        >
          {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
        </button>
      </div>
    </div>
  );
}
