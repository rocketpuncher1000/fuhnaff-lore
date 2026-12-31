import { useEffect, useMemo, useRef, useState } from "react";
import { X, ArrowBigLeft, ArrowBigRight, Heart, Link } from "lucide-react";
import { useDialog } from "@/hooks/useDialog";
import type { LoreIndex } from "@/lib/lore";
import type { LoreCardData, Rating } from "@/types/lore";
import FearRating from "./FearRating";
import FeedImage from "./FeedImage";

type Props = {
  card: LoreCardData;
  index: LoreIndex;
  saved: boolean;
  onToggleSaved: (id: string) => void;
  onOpen: (id: string) => void; // follow a link to another entry
  onPickGame: (game: string) => void;
  ratingsEnabled: boolean;
  rating?: Rating;
  myRating?: number;
  onRate: (id: string, value: number) => Promise<boolean>;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  isFirst: boolean;
  isLast: boolean;
  crtEnabled: boolean;
};

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline gap-2">
      <span className="font-mono text-[10px] text-muted tracking-widest uppercase shrink-0">{label}</span>
      <span className="font-mono text-xs text-parchment truncate">{value}</span>
    </div>
  );
}

const SWIPE_THRESHOLD = 50;
const CLOSE_ANIMATION_MS = 280;

const actionClasses =
  "flex items-center gap-2 font-mono text-xs bg-panel-raised border border-hairline hover:border-marquee px-3 py-2 rounded-sm cursor-pointer";
const chipClasses =
  "font-mono text-[10px] uppercase tracking-wide bg-static/20 text-parchment border border-static/60 hover:border-marquee px-2 py-1 rounded-sm cursor-pointer";

export default function CardFullView({
  card,
  index,
  saved,
  onToggleSaved,
  onOpen,
  onPickGame,
  ratingsEnabled,
  rating,
  myRating,
  onRate,
  onClose,
  onPrev,
  onNext,
  isFirst,
  isLast,
  crtEnabled,
}: Props) {
  const dialogRef = useDialog<HTMLDivElement>();
  const related = useMemo(() => index.related(card), [index, card]);
  const paragraphs = useMemo(
    () => (card.longDescription || card.shortDescription).split("\n\n").map((text) => index.link(text, card)),
    [index, card]
  );

  const [copiedId, setCopiedId] = useState("");
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedId(card.id);
    } catch {
      // Clipboard blocked: the address bar already holds the same link.
    }
  }

  // Start each entry at its top, not where the last one was scrolled to.
  useEffect(() => {
    dialogRef.current?.scrollTo(0, 0);
  }, [card, dialogRef]);

  const [direction, setDirection] = useState<"next" | "prev">("next");
  const [closing, setClosing] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const goPrev = () => {
    if (isFirst || closing) return;
    setDirection("prev");
    onPrev();
  };
  const goNext = () => {
    if (isLast || closing) return;
    setDirection("next");
    onNext();
  };
  const handleClose = () => {
    if (closing) return;
    setClosing(true);
    window.setTimeout(onClose, CLOSE_ANIMATION_MS);
  };

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "ArrowLeft") goPrev();
      else if (e.key === "ArrowRight") goNext();
      else if (e.key === "Escape") handleClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFirst, isLast, closing, onPrev, onNext]);

  function handleTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0].clientX;
  }
  function handleTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null) return;
    const delta = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (delta <= -SWIPE_THRESHOLD) goNext();
    else if (delta >= SWIPE_THRESHOLD) goPrev();
  }

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={card.name}
      tabIndex={-1}
      className={`fixed outline-none isolate inset-0 z-50 bg-void scanlines text-parchment overflow-y-auto [perspective:1000px] ${
        crtEnabled ? "crt-mode" : ""
      }`}
    >
      <button
        onClick={handleClose}
        aria-label="Close"
        className="glitch-self fixed top-4 right-4 z-10 text-parchment bg-signal hover:brightness-110 p-2 rounded-sm cursor-pointer"
      >
        <X />
      </button>

      <div
        key={card.id}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className={`min-h-screen w-full max-w-5xl mx-auto flex flex-col lg:flex-row items-stretch gap-8 lg:gap-12 p-6 pt-16 lg:p-14 ${
          closing ? "animate-feed-out" : direction === "next" ? "animate-feed-in-next" : "animate-feed-in-prev"
        }`}
      >
        {/* picture */}
        <div className="relative viewfinder w-full lg:w-1/2 aspect-square bg-panel border border-hairline rounded-sm flex items-center justify-center overflow-hidden shrink-0">
          <FeedImage src={card.image} alt={card.name} width={1000} className="p-4" eager />
        </div>

        {/* details */}
        <div className="w-full lg:w-1/2 flex flex-col gap-4">
          <div>
            <p className="font-mono text-[10px] text-marquee tracking-widest uppercase">{card.category}</p>
            <h1 className="font-display text-4xl sm:text-5xl leading-none text-parchment mt-1">{card.name}</h1>
          </div>

          <div className="flex flex-col gap-1.5 border-t border-hairline pt-4">
            {card.category === "character" && (
              <>
                <Field label="Debut" value={card.game} />
                <Field label="Type" value={card.type} />
              </>
            )}
            {card.category === "place" && <Field label="Location" value={card.location} />}
            {(card.category === "movie" || card.category === "game") && (
              <Field label="Release" value={card.releaseDate} />
            )}
            {card.category === "book" && <Field label="Author" value={card.author} />}
          </div>

          {card.appearsIn.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {card.appearsIn.map((game) => (
                <button
                  key={game}
                  type="button"
                  onClick={() => onPickGame(game)}
                  title={`Show everything from ${game}`}
                  className={chipClasses}
                >
                  {game}
                </button>
              ))}
            </div>
          )}

          {paragraphs.map((parts, i) => (
            <p key={i} className="font-sans text-sm sm:text-base text-muted leading-relaxed">
              {parts.map(({ text, card: target }, j) =>
                target ? (
                  <button
                    key={j}
                    type="button"
                    onClick={() => onOpen(target.id)}
                    className="inline text-left text-marquee underline decoration-marquee-dim underline-offset-2 hover:text-parchment cursor-pointer"
                  >
                    {text}
                  </button>
                ) : (
                  text
                )
              )}
            </p>
          ))}

          {ratingsEnabled && (
            <FearRating rating={rating} mine={myRating} onRate={(value) => onRate(card.id, value)} />
          )}

          <div className="flex flex-wrap gap-2">
            <button type="button" aria-pressed={saved} onClick={() => onToggleSaved(card.id)} className={actionClasses}>
              <Heart className={`w-4 h-4 ${saved ? "text-signal" : ""}`} fill={saved ? "currentColor" : "none"} />
              {saved ? "Saved" : "Save"}
            </button>
            <button type="button" onClick={copyLink} className={actionClasses}>
              <Link className="w-4 h-4" />
              {copiedId === card.id ? "Link copied" : "Copy link"}
            </button>
          </div>

          {related.length > 0 && (
            <div className="border-t border-hairline pt-4">
              <h2 className="font-mono text-[10px] text-muted tracking-widest uppercase mb-2">Connected files</h2>
              <div className="grid grid-cols-3 gap-2">
                {related.map((other) => (
                  <button
                    key={other.id}
                    type="button"
                    onClick={() => onOpen(other.id)}
                    className="text-left bg-panel border border-hairline hover:border-marquee rounded-sm overflow-hidden cursor-pointer"
                  >
                    <span className="flex h-20 items-center justify-center bg-panel-raised">
                      <FeedImage src={other.image} alt="" width={200} className="p-1" />
                    </span>
                    <span className="block px-2 py-1.5 font-mono text-[10px] text-parchment truncate">{other.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* navigation */}
          <div className="flex gap-3 mt-auto pt-6">
            <button
              onClick={goPrev}
              disabled={isFirst}
              aria-label="Previous (or press Left Arrow)"
              className="glitch-self bg-panel-raised border border-hairline hover:border-marquee px-4 py-2 rounded-sm disabled:opacity-30"
            >
              <ArrowBigLeft className="w-5 h-5" />
            </button>
            <button
              onClick={goNext}
              disabled={isLast}
              aria-label="Next (or press Right Arrow)"
              className="glitch-self bg-panel-raised border border-hairline hover:border-marquee px-4 py-2 rounded-sm disabled:opacity-30"
            >
              <ArrowBigRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
