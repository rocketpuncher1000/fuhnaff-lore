import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useArchive } from "@/hooks/useArchive";
import { clearanceTitle, firstSentence, isClassified, redactedCount, splitSecrets } from "@/lib/clearance";
import type { LoreCardData } from "@/types/lore";
import FeedImage from "./FeedImage";
import { RedactedTerm } from "./Redacted";

const TOOLTIP_WIDTH = 288;
const SHOW_DELAY_MS = 180;

const HEADINGS: Record<LoreCardData["category"], string> = {
  character: "Animatronic schematic",
  place: "Site plan",
  book: "Evidence tag · printed matter",
  game: "Case reference · software",
  movie: "Evidence tag · film reel",
};

function details(card: LoreCardData): [string, string][] {
  switch (card.category) {
    case "character":
      return [
        ["First seen", card.game],
        ["Type", card.type],
      ];
    case "place":
      return [["Location", card.location]];
    case "book":
      return [["Author", card.author]];
    default:
      return [["Released", card.releaseDate]];
  }
}

// A link to another file. Hovering or focusing it pulls up that file's
// schematic card; clicking it opens the file.
export default function Mention({
  card,
  onOpen,
  children,
}: {
  card: LoreCardData;
  onOpen: (id: string) => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const timer = useRef<number>(0);
  const [place, setPlace] = useState<{ top: number; left: number; above: boolean } | null>(null);
  const tooltipId = useId();

  function show(delay: number) {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const rect = ref.current?.getBoundingClientRect();
      if (!rect) return;
      const above = rect.bottom + 260 > window.innerHeight && rect.top > 260;
      const left = Math.min(Math.max(8, rect.left), window.innerWidth - TOOLTIP_WIDTH - 8);
      setPlace({ top: above ? rect.top - 8 : rect.bottom + 8, left, above });
    }, delay);
  }
  function hide() {
    window.clearTimeout(timer.current);
    setPlace(null);
  }

  // The card is placed once, so it goes away rather than drift on scroll.
  useEffect(() => {
    if (!place) return;
    const onScroll = () => setPlace(null);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setPlace(null);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [place]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <>
      <button
        ref={ref}
        type="button"
        onClick={() => {
          hide();
          onOpen(card.id);
        }}
        onPointerEnter={(e) => e.pointerType === "mouse" && show(SHOW_DELAY_MS)}
        onPointerLeave={hide}
        onFocus={() => show(0)}
        onBlur={hide}
        aria-describedby={place ? tooltipId : undefined}
        className="mention"
      >
        {children}
      </button>
      {place &&
        createPortal(
          <div
            id={tooltipId}
            role="tooltip"
            className="fixed z-[60] pointer-events-none"
            style={{
              top: place.top,
              left: place.left,
              width: TOOLTIP_WIDTH,
              transform: place.above ? "translateY(-100%)" : undefined,
            }}
          >
            <BlueprintCard card={card} />
          </div>,
          document.body
        )}
    </>
  );
}

export function BlueprintCard({ card }: { card: LoreCardData }) {
  const { clearance, ratings } = useArchive();
  const classified = isClassified(card, clearance);
  const blueprint = card.category === "character" || card.category === "place";
  const rating = ratings[card.id];
  const hidden = redactedCount(card, clearance);
  const flashing = /\.gif(\?|$)/i.test(card.image ?? "");

  return (
    <div className={`${blueprint ? "blueprint" : "evidence-tag"} rounded-sm p-3 shadow-2xl text-left`}>
      <p className="font-mono text-[9px] tracking-[0.2em] uppercase opacity-80">{HEADINGS[card.category]}</p>
      <div className="flex gap-3 mt-2">
        <div className="w-16 h-16 shrink-0 flex items-center justify-center bg-black/20 border border-current/30 overflow-hidden">
          {classified ? (
            <span className="font-mono text-[8px] uppercase">classified</span>
          ) : (
            <FeedImage src={card.image} alt="" width={160} className="p-1" />
          )}
        </div>
        <div className="min-w-0">
          <p className="font-display text-lg leading-tight">
            {classified ? <RedactedTerm text={card.name} /> : card.name}
          </p>
          {!classified &&
            details(card).map(([label, value]) => (
              <p key={label} className="font-mono text-[10px] leading-snug truncate">
                <span className="opacity-70 uppercase">{label}:</span> {value}
              </p>
            ))}
        </div>
      </div>

      {card.category === "character" && (
        <p className="font-mono text-[10px] uppercase tracking-wide mt-2 flex items-center gap-2">
          <span className="opacity-70">Threat level</span>
          {rating ? <ThreatPips value={rating.average} /> : <span>unrated</span>}
        </p>
      )}

      <p className="text-xs leading-snug mt-2">
        {classified
          ? `This subject's file needs ${clearanceTitle(2)} clearance.`
          : splitSecrets(firstSentence(card.shortDescription), clearance).map((part, i) =>
              part.secret ? <RedactedTerm key={i} text={part.text} /> : part.text
            )}
      </p>

      {(hidden > 0 || flashing) && (
        <div className="flex flex-wrap gap-1.5 mt-2.5">
          {hidden > 0 && (
            <span className="warning-badge">
              {hidden} {hidden === 1 ? "paragraph" : "paragraphs"} above your clearance
            </span>
          )}
          {flashing && <span className="warning-badge">Flashing image</span>}
        </div>
      )}
    </div>
  );
}

export function ThreatPips({ value }: { value: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value.toFixed(1)} of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span
          key={n}
          aria-hidden="true"
          className={`inline-block w-2.5 h-2.5 border border-current ${n <= Math.round(value) ? "bg-current" : ""}`}
        />
      ))}
    </span>
  );
}
