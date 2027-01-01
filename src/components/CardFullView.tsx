import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowBigLeft, ArrowBigRight, Heart, Link, Lock, Paperclip, X } from "lucide-react";
import { useArchive } from "@/hooks/useArchive";
import { backdropFor } from "@/lib/backdrops";
import { useDialog } from "@/hooks/useDialog";
import {
  clearanceTitle,
  isClassified,
  paragraphLevel,
  redactedCount,
  splitSecrets,
  type Clearance,
} from "@/lib/clearance";
import type { LoreIndex } from "@/lib/lore";
import { fileNumber, stampFor } from "@/lib/stamps";
import type { VariantIndex } from "@/lib/variants";
import type { LoreCardData, Rating } from "@/types/lore";
import FearRating from "./FearRating";
import FeedImage from "./FeedImage";
import FeedMedia from "./FeedMedia";
import Mention, { ThreatPips } from "./Mention";
import { RedactedBlock, RedactedTerm } from "./Redacted";
import Stamp from "./Stamp";
import StickyNote from "./StickyNote";
import TrailerTape from "./TrailerTape";

type Props = {
  card: LoreCardData;
  index: LoreIndex;
  variants: VariantIndex;
  saved: boolean;
  onToggleSaved: (id: string) => void;
  onOpen: (id: string) => void; // follow a link to another entry
  onSwap: (id: string) => void; // switch to another form of the same subject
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
};

const SECTION: Record<LoreCardData["category"], string> = {
  character: "Animatronic",
  place: "Location",
  movie: "Film",
  book: "Book",
  game: "Game",
};

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline gap-2">
      <span className="font-mono text-[10px] text-crt-dim tracking-widest uppercase shrink-0 w-20">{label}</span>
      <span className="font-mono text-xs text-crt truncate">{value}</span>
    </div>
  );
}

// The name at the top of the file. Reads "classified" until the reader
// overrides their clearance for it.
const NAME_KEY = -1;

const SWIPE_THRESHOLD = 50;
const CLOSE_ANIMATION_MS = 280;

const typedButton =
  "flex items-center gap-2 font-mono text-xs text-ink bg-paper border border-ink/40 hover:border-ink hover:bg-white/40 px-3 py-2 rounded-[2px] cursor-pointer disabled:opacity-30 disabled:cursor-default";
const fileButton = `glitch-self ${typedButton} justify-center min-h-12 sm:min-w-44`;
const crtChip =
  "font-mono text-[10px] uppercase tracking-wide text-amber border border-amber/50 hover:border-amber hover:bg-amber/10 px-2 py-1 rounded-[2px] cursor-pointer";

export default function CardFullView({
  card,
  index,
  variants,
  saved,
  onToggleSaved,
  onOpen,
  onSwap,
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
}: Props) {
  const dialogRef = useDialog<HTMLDivElement>();
  const { clearance, setClearance } = useArchive();
  const related = useMemo(() => index.related(card), [index, card]);
  const forms = useMemo(() => variants.variants(card), [variants, card]);
  const identity = useMemo(() => variants.identity(card), [variants, card]);

  // Paragraphs the reader chose to read above their clearance, per file.
  const [override, setOverride] = useState<{ id: string; keys: Set<number> }>({ id: "", keys: new Set() });
  const revealed = override.id === card.id ? override.keys : new Set<number>();
  const reveal = (key: number) => setOverride({ id: card.id, keys: new Set([...revealed, key]) });

  const classified = isClassified(card, clearance) && !revealed.has(NAME_KEY);
  const paragraphs = (card.longDescription || card.shortDescription).split("\n\n");
  const hiddenCount = redactedCount(card, clearance);
  const stamp = stampFor(card, rating);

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

  // Text with secret names blacked out and other files linked.
  function renderText(text: string, level: Clearance, key: number) {
    return splitSecrets(text, level).map((part, i) =>
      part.secret ? (
        <RedactedTerm key={i} text={part.text} onReveal={() => reveal(key)} />
      ) : (
        index.link(part.text, card).map(({ text: piece, card: target }, j) =>
          target ? (
            <Mention key={`${i}-${j}`} card={target} onOpen={onOpen}>
              {piece}
            </Mention>
          ) : (
            piece
          )
        )
      )
    );
  }

  const nextLevel = Math.min(2, clearance + 1) as Clearance;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={classified ? "Classified file" : card.name}
      tabIndex={-1}
      className="fixed outline-none isolate inset-0 z-50 desk text-ink overflow-y-auto [perspective:1000px]"
    >
      <button onClick={handleClose} aria-label="Close file" className="glitch-self close-file fixed top-3 right-3 z-10">
        <X className="w-4 h-4" />
        <span className="hidden sm:inline">Close file</span>
      </button>

      <div
        key={card.id}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className={`min-h-screen w-full max-w-6xl mx-auto px-3 pt-16 pb-10 sm:px-8 ${
          closing ? "animate-feed-out" : direction === "next" ? "animate-feed-in-next" : "animate-feed-in-prev"
        }`}
      >
        <article className="case-file paper-grid coffee-stain relative">
          <span aria-hidden="true" className="case-file-tab">
            {SECTION[card.category]} · File {fileNumber(card.id)}
          </span>

          {/* letterhead */}
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-ink/70 pb-2">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-soft">
              Fazbear Entertainment, Inc. · Asset &amp; incident file
            </p>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-soft">
              Reader clearance: {clearanceTitle(clearance)}
            </p>
          </div>

          <div className="relative mt-4 pr-28 sm:pr-40 min-h-16">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-stamp">{SECTION[card.category]}</p>
            {classified ? (
              <div className="flex flex-wrap items-center gap-3 mt-1">
                <h1 className="font-display text-3xl sm:text-5xl leading-none">
                  <RedactedTerm text={card.name} />
                  <span className="sr-only">Classified subject</span>
                </h1>
                <button type="button" onClick={() => reveal(NAME_KEY)} className="override-button">
                  Override clearance
                </button>
              </div>
            ) : (
              <h1 className="font-display text-3xl sm:text-5xl leading-none mt-1">{card.name}</h1>
            )}
            <div className="absolute top-0 right-0 flex flex-col items-end gap-1">
              {stamp && <Stamp kind={stamp} className="text-xl sm:text-3xl" tilt={-10} />}
              {hiddenCount > 0 && <Stamp kind="CLASSIFIED" className="text-sm sm:text-lg" tilt={6} />}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mt-6">
            {/* evidence and spec sheet */}
            <div className="lg:col-span-5 flex flex-col gap-6">
              <figure className="relative mx-auto w-full max-w-sm">
                <div className="polaroid aspect-square" style={{ rotate: "-1.5deg" }}>
                  <div className="w-full h-full bg-ink flex items-center justify-center overflow-hidden">
                    {classified ? (
                      <span className="font-mono text-xs text-paper/80 uppercase tracking-widest">photo withheld</span>
                    ) : (
                      <FeedMedia key={card.id} card={card} />
                    )}
                  </div>
                  <figcaption className="font-hand text-lg text-ink text-center mt-1.5 truncate">
                    {classified ? "subject unknown" : card.name}
                  </figcaption>
                </div>
                <Paperclip aria-hidden="true" className="absolute -top-3 left-10 w-8 h-8 text-ink/60 -rotate-12" />
              </figure>

              <section aria-label="Spec sheet" className="crt-panel">
                <p className="font-mono text-[10px] text-crt-dim tracking-[0.25em] uppercase mb-3">
                  &gt; {card.category === "character" ? "Unit spec sheet" : "File record"}
                </p>

                {(forms.length > 0 || identity) && !classified && (
                  <div className="mb-3">
                    <p className="font-mono text-[10px] text-crt-dim tracking-widest uppercase mb-1.5">Form</p>
                    <div className="flex flex-wrap gap-1">
                      {forms.map(({ card: form, label }) => (
                        <button
                          key={form.id}
                          type="button"
                          aria-pressed={form === card}
                          onClick={() => form !== card && onSwap(form.id)}
                          title={form.name}
                          className="state-toggle"
                        >
                          {label}
                        </button>
                      ))}
                      {identity && identity.card !== card && (
                        clearance >= 2 ? (
                          <button type="button" onClick={() => onSwap(identity.card.id)} className="state-toggle">
                            Identity: {identity.card.name}
                          </button>
                        ) : (
                          <span className="state-toggle state-locked" title={`Needs ${clearanceTitle(2)} clearance`}>
                            <Lock aria-hidden="true" className="w-3 h-3" />
                            Identity <RedactedTerm text={identity.card.name} />
                            <span className="sr-only">, needs {clearanceTitle(2)} clearance</span>
                          </span>
                        )
                      )}
                      {identity && identity.card === card && clearance >= 2 &&
                        identity.forms.map((form) => (
                          <button key={form.id} type="button" onClick={() => onSwap(form.id)} className="state-toggle">
                            Worn: {form.name}
                          </button>
                        ))}
                    </div>
                  </div>
                )}

                {!classified && (
                  <div className="flex flex-col gap-1.5">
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
                    {card.category === "character" && (
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono text-[10px] text-crt-dim tracking-widest uppercase shrink-0 w-20">
                          Threat
                        </span>
                        <span className="font-mono text-xs text-crt">
                          {rating ? <ThreatPips value={rating.average} /> : "unrated"}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {card.appearsIn.length > 0 && (
                  <div className="mt-4">
                    <p className="font-mono text-[10px] text-crt-dim tracking-widest uppercase mb-1.5">On record in</p>
                    <div className="flex flex-wrap gap-1.5">
                      {card.appearsIn.map((game) => (
                        <button
                          key={game}
                          type="button"
                          onClick={() => onPickGame(game)}
                          title={`Show every file from ${game}`}
                          className={crtChip}
                        >
                          {game}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              {ratingsEnabled && !classified && (
                <StickyNote tilt={-1.5} className="self-start">
                  <p className="font-hand text-xl leading-none mb-1">How scared were you?</p>
                  <FearRating rating={rating} mine={myRating} onRate={(value) => onRate(card.id, value)} />
                </StickyNote>
              )}
            </div>

            {/* the report itself */}
            <div className="lg:col-span-7 flex flex-col gap-4">
              <h2 className="font-mono text-[10px] uppercase tracking-[0.25em] text-ink-soft">Field report</h2>

              {paragraphs.map((text, i) => {
                const needed = paragraphLevel(card, text, i);
                const open = revealed.has(i);
                if (needed > clearance && !open) {
                  return <RedactedBlock key={i} length={text.length} level={needed} onReveal={() => reveal(i)} />;
                }
                return (
                  <p key={i} className="font-sans text-[15px] sm:text-base text-ink leading-relaxed">
                    {renderText(text, open ? 2 : clearance, i)}
                  </p>
                );
              })}

              {hiddenCount > 0 && (
                <StickyNote tilt={1.2} tone="pink" className="self-start max-w-sm">
                  <p className="font-hand text-xl leading-snug">
                    {hiddenCount} {hiddenCount === 1 ? "paragraph is" : "paragraphs are"} above your{" "}
                    {clearanceTitle(clearance)} clearance.
                  </p>
                  <button type="button" onClick={() => setClearance(nextLevel)} className="font-mono text-xs underline mt-1 cursor-pointer">
                    Raise my clearance to {clearanceTitle(nextLevel)}
                  </button>
                </StickyNote>
              )}

              {card.trailer && !classified && <TrailerTape key={card.id} trailer={card.trailer} />}

              <div className="flex flex-wrap gap-2 mt-2">
                <button type="button" aria-pressed={saved} onClick={() => onToggleSaved(card.id)} className={typedButton}>
                  <Heart className={`w-4 h-4 ${saved ? "text-stamp" : ""}`} fill={saved ? "currentColor" : "none"} />
                  {saved ? "Pinned to your desk" : "Pin to your desk"}
                </button>
                <button type="button" onClick={copyLink} className={typedButton}>
                  <Link className="w-4 h-4" />
                  {copiedId === card.id ? "Link copied" : "Copy link"}
                </button>
              </div>

              {related.length > 0 && (
                <div className="border-t-2 border-dashed border-ink/30 pt-4 mt-2">
                  <h2 className="font-mono text-[10px] text-ink-soft tracking-[0.25em] uppercase mb-3">Cross-referenced files</h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {related.map((other) => {
                      const hidden = isClassified(other, clearance);
                      return (
                        <button
                          key={other.id}
                          type="button"
                          onClick={() => onOpen(other.id)}
                          aria-label={hidden ? "Classified file" : undefined}
                          className="evidence-tag-card text-left cursor-pointer"
                        >
                          <span className="flex h-20 items-center justify-center bg-ink overflow-hidden">
                            {hidden ? (
                              <span className="font-mono text-[9px] text-paper/80 uppercase">withheld</span>
                            ) : (
                              <FeedImage src={other.image} alt="" width={200} className="p-1" backdrop={backdropFor(other)} />
                            )}
                          </span>
                          <span className="block px-2 py-1.5 font-mono text-[10px] text-ink truncate">
                            {hidden ? <RedactedTerm text={other.name} /> : other.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          <nav aria-label="Other files" className="mt-10 pt-5 border-t-2 border-ink/80">
            <div className="grid grid-cols-2 gap-3 sm:flex sm:justify-between">
              <button onClick={goPrev} disabled={isFirst} title="Keyboard: left arrow" className={fileButton}>
                <ArrowBigLeft aria-hidden="true" className="w-5 h-5" />
                Previous file
              </button>
              <button onClick={goNext} disabled={isLast} title="Keyboard: right arrow" className={fileButton}>
                Next file
                <ArrowBigRight aria-hidden="true" className="w-5 h-5" />
              </button>
            </div>
            <p className="mt-5 text-center font-mono text-[10px] uppercase tracking-widest text-ink-soft">
              Property of Fazbear Entertainment. Do not remove.
            </p>
          </nav>
        </article>
      </div>
    </div>
  );
}
