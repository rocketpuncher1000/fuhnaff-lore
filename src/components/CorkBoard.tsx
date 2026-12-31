import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from "react";
import { Maximize, RotateCcw, X, ZoomIn, ZoomOut } from "lucide-react";
import { useArchive } from "@/hooks/useArchive";
import { useStored } from "@/hooks/useStored";
import {
  boardBounds,
  buildBoard,
  layoutBoard,
  mentionGraph,
  PIN_SIZE,
  threadsFor,
  type Pin,
  type Point,
} from "@/lib/board";
import { clearanceTitle, isClassified, splitSecrets, type Clearance } from "@/lib/clearance";
import type { LoreIndex } from "@/lib/lore";
import { fileNumber, tilt } from "@/lib/stamps";
import type { LoreCardData } from "@/types/lore";
import FeedImage from "./FeedImage";
import { RedactedTerm } from "./Redacted";
import Stamp from "./Stamp";

const SECTION: Record<LoreCardData["category"], string> = {
  character: "Animatronic",
  place: "Location",
  movie: "Film",
  book: "Book",
  game: "Game",
};

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 2.2;
const clampZoom = (k: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, k));
// How far a press can wander, in screen pixels, and still count as a click.
const CLICK_SLOP = 5;

type View = { x: number; y: number; k: number };

type Drag =
  | { kind: "pan"; pointer: number; startX: number; startY: number; view: View }
  | { kind: "pin"; pointer: number; id: string; startX: number; startY: number; origin: Point; moved: boolean }
  | { kind: "pinch"; distance: number; mid: Point; view: View };

type Props = {
  cards: LoreCardData[];
  index: LoreIndex;
  games: string[];
  thread: string;
  onThread: (thread: string) => void;
  onOpen: (id: string) => void;
  onClose: () => void;
};

// Text with secret names blacked out at the reader's clearance.
function Secretive({ text, clearance }: { text: string; clearance: Clearance }) {
  return (
    <>
      {splitSecrets(text, clearance).map((part, i) =>
        part.secret ? <RedactedTerm key={i} text={part.text} /> : part.text,
      )}
    </>
  );
}

export default function CorkBoard({ cards, index, games, thread, onThread, onOpen, onClose }: Props) {
  const { clearance } = useArchive();
  const threads = useMemo(() => threadsFor(games), [games]);
  const current = threads.some((t) => t.value === thread) ? thread : "all";

  const graph = useMemo(() => mentionGraph(cards, index), [cards, index]);
  const board = useMemo(() => buildBoard(current, cards, graph, clearance), [current, cards, graph, clearance]);
  // Laid out with every string in place, so pins don't jump around when the
  // clearance changes (and the layout gives nothing away).
  const auto = useMemo(() => layoutBoard(buildBoard(current, cards, graph, 2)), [current, cards, graph]);

  // Where the reader has dragged pins to, per board.
  const [moved, setMoved] = useStored<Record<string, Record<string, Point>>>("caseBoardPins", {});
  const [live, setLive] = useState<{ id: string; at: Point } | null>(null);
  const positions = useMemo(() => {
    const out: Record<string, Point> = { ...auto, ...moved[current] };
    if (live) out[live.id] = live.at;
    return out;
  }, [auto, moved, current, live]);
  const movePin = useCallback(
    (id: string, at: Point) => setMoved((all) => ({ ...all, [current]: { ...all[current], [id]: at } })),
    [current, setMoved],
  );

  // ---- the camera: pan and zoom ----
  const viewportRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 1 });
  const viewRef = useRef(view);
  viewRef.current = view;

  const fit = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    const { minX, minY, maxX, maxY } = boardBounds(board, { ...auto, ...moved[current] });
    const w = el.clientWidth;
    const h = el.clientHeight;
    const k = clampZoom(Math.min(w / (maxX - minX + 80), h / (maxY - minY + 80), 1.1));
    setView({ k, x: w / 2 - k * ((minX + maxX) / 2), y: h / 2 - k * ((minY + maxY) / 2) });
  }, [board, auto, moved, current]);

  // Frame the whole board each time a new one goes up, or its pins are reset.
  const [refit, setRefit] = useState(0);
  useLayoutEffect(() => fit(), [current, board.sealed, refit]); // eslint-disable-line react-hooks/exhaustive-deps

  const zoomAt = useCallback((sx: number, sy: number, factor: number) => {
    setView((v) => {
      const k = clampZoom(v.k * factor);
      const wx = (sx - v.x) / v.k;
      const wy = (sy - v.y) / v.k;
      return { k, x: sx - wx * k, y: sy - wy * k };
    });
  }, []);
  const zoomCentre = (factor: number) => {
    const el = viewportRef.current;
    if (el) zoomAt(el.clientWidth / 2, el.clientHeight / 2, factor);
  };

  // The wheel zooms the board instead of scrolling the page. React's own
  // wheel handler is passive, so it can't stop the scroll.
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      zoomAt(e.clientX - rect.left, e.clientY - rect.top, Math.exp(-delta * 0.0015));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAt, board.sealed]);

  // ---- dragging pins, panning and pinching ----
  const drag = useRef<Drag | null>(null);
  const pointers = useRef(new Map<number, Point>());
  const suppressClick = useRef(false);
  const [panning, setPanning] = useState(false);

  const local = (e: { clientX: number; clientY: number }): Point => {
    const rect = viewportRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  function onPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    const at = local(e);
    pointers.current.set(e.pointerId, at);

    if (pointers.current.size === 2) {
      // A second finger turns any drag into a pinch.
      const [a, b] = [...pointers.current.values()];
      drag.current = {
        kind: "pinch",
        distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
        mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        view: viewRef.current,
      };
      for (const id of pointers.current.keys()) e.currentTarget.setPointerCapture(id);
      setLive(null);
      setPanning(false);
      return;
    }
    const pinEl = (e.target as HTMLElement).closest<HTMLElement>("[data-pin]");
    const id = pinEl?.dataset.pin;
    if (id && positions[id]) {
      drag.current = {
        kind: "pin",
        pointer: e.pointerId,
        id,
        startX: at.x,
        startY: at.y,
        origin: positions[id],
        moved: false,
      };
    } else {
      // A pin isn't captured until it moves: capturing on press would send
      // its click to the board instead of the pin.
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { kind: "pan", pointer: e.pointerId, startX: at.x, startY: at.y, view: viewRef.current };
      setPanning(true);
    }
  }

  function onPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(e.pointerId)) return;
    const at = local(e);
    pointers.current.set(e.pointerId, at);
    const d = drag.current;
    if (!d) return;
    if (d.kind === "pinch") {
      const [a, b] = [...pointers.current.values()];
      if (!a || !b) return;
      const k = clampZoom(d.view.k * (Math.hypot(a.x - b.x, a.y - b.y) / d.distance));
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const wx = (d.mid.x - d.view.x) / d.view.k;
      const wy = (d.mid.y - d.view.y) / d.view.k;
      setView({ k, x: mid.x - wx * k, y: mid.y - wy * k });
      return;
    }
    if (d.pointer !== e.pointerId) return;
    const dx = at.x - d.startX;
    const dy = at.y - d.startY;
    if (d.kind === "pan") {
      setView({ ...d.view, x: d.view.x + dx, y: d.view.y + dy });
      return;
    }
    if (!d.moved) {
      if (Math.hypot(dx, dy) < CLICK_SLOP) return;
      d.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const k = viewRef.current.k;
    setLive({ id: d.id, at: { x: Math.round(d.origin.x + dx / k), y: Math.round(d.origin.y + dy / k) } });
  }

  function onPointerUp(e: ReactPointerEvent<HTMLDivElement>) {
    pointers.current.delete(e.pointerId);
    const d = drag.current;
    if (d?.kind === "pin" && d.pointer === e.pointerId) {
      if (d.moved && live) {
        movePin(live.id, live.at);
        // The browser fires a click after a drag that ends on the pin.
        suppressClick.current = true;
        window.setTimeout(() => (suppressClick.current = false), 0);
      }
      setLive(null);
    }
    if (d?.kind === "pinch" || pointers.current.size === 0) {
      drag.current = null;
      setPanning(false);
    }
  }

  // ---- what's lit up ----
  const [focus, setFocus] = useState<string | null>(null);
  const lit = useMemo(() => {
    if (!focus) return null;
    const ids = new Set([focus]);
    for (const s of board.strings) {
      if (s.from === focus) ids.add(s.to);
      if (s.to === focus) ids.add(s.from);
    }
    return ids;
  }, [focus, board.strings]);

  function activate(pin: Pin) {
    if (suppressClick.current) return;
    if (pin.kind === "entry") onOpen(pin.id);
    else if (pin.kind === "case") onThread(pin.id);
  }

  // Arrow keys move the focused pin; Shift moves it further.
  function onPinKey(e: ReactKeyboardEvent, id: string) {
    const step = e.shiftKey ? 80 : 20;
    const moves: Record<string, [number, number]> = {
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
    };
    const move = moves[e.key];
    const at = positions[id];
    if (!move || !at) return;
    e.preventDefault();
    movePin(id, { x: at.x + move[0], y: at.y + move[1] });
  }

  const untangle = () => {
    setMoved((all) => {
      const rest = { ...all };
      delete rest[current];
      return rest;
    });
    // Positions change on the next render; frame them after it.
    setRefit((n) => n + 1);
  };

  const pinById = useMemo(() => new Map(board.pins.map((p) => [p.id, p])), [board.pins]);
  const label = (id: string) => {
    const pin = pinById.get(id);
    if (!pin) return id;
    if (pin.kind === "entry")
      return isClassified(pin.card, clearance) ? `classified file ${fileNumber(pin.id)}` : pin.card.name;
    if (pin.kind === "case") return `Case ${pin.file.number}: ${pin.file.title}`;
    return pin.note.kind === "theory" ? "a theory note" : "a lead note";
  };

  const caseFile = board.caseFile;
  const caseThreads = threads.filter((t) => t.group === "cases");
  const gameThreads = threads.filter((t) => t.group === "games");

  return (
    <section aria-labelledby="board-title" className="w-full pb-10">
      {/* toolbar, on the same manila as the filing drawer */}
      <div className="folder-drawer w-full py-2.5 px-4 sm:px-8 flex flex-wrap items-center gap-2 sm:gap-3">
        <label className="flex items-center gap-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink/70">Thread</span>
          <select
            value={current}
            onChange={(e) => onThread(e.target.value)}
            className="appearance-none bg-paper text-ink font-mono text-xs tracking-wide px-3 py-2 rounded-[2px] border border-ink/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-ink cursor-pointer max-w-[64vw] sm:max-w-xs"
          >
            <optgroup label="Case files">
              {caseThreads.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </optgroup>
            <optgroup label="Timeline, by game">
              {gameThreads.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </optgroup>
          </select>
        </label>

        <div className="flex items-center gap-1 ml-auto">
          <button type="button" className="board-tool" onClick={() => zoomCentre(1 / 1.25)} aria-label="Zoom out">
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="font-mono text-[10px] tabular-nums w-10 text-center text-ink/70" aria-live="polite">
            {Math.round(view.k * 100)}%
          </span>
          <button type="button" className="board-tool" onClick={() => zoomCentre(1.25)} aria-label="Zoom in">
            <ZoomIn className="w-4 h-4" />
          </button>
          <button type="button" className="board-tool" onClick={fit} title="Fit the board on screen">
            <Maximize className="w-4 h-4" />
            <span className="hidden sm:inline">Fit</span>
          </button>
          <button type="button" className="board-tool" onClick={untangle} title="Put every pin back where it started">
            <RotateCcw className="w-4 h-4" />
            <span className="hidden sm:inline">Untangle</span>
          </button>
          <button type="button" className="board-tool" onClick={onClose} title="Back to the file drawer">
            <X className="w-4 h-4" />
            <span className="hidden sm:inline">Close board</span>
          </button>
        </div>
      </div>

      <div className="px-2 sm:px-6">
        {/* case header */}
        <div className="mt-5 mb-4 flex flex-wrap items-end gap-x-6 gap-y-2 px-1">
          <h2 id="board-title" className="font-display text-2xl sm:text-3xl text-parchment leading-tight">
            {caseFile ? (
              <>
                <span className="font-mono text-xs sm:text-sm text-marquee tracking-[0.2em] block mb-1">
                  CASE {caseFile.number}
                </span>
                {caseFile.title}
              </>
            ) : current.startsWith("game:") ? (
              <>
                <span className="font-mono text-xs sm:text-sm text-marquee tracking-[0.2em] block mb-1">TIMELINE</span>
                {current.slice(5)}
              </>
            ) : (
              <>
                <span className="font-mono text-xs sm:text-sm text-marquee tracking-[0.2em] block mb-1">
                  THE INVESTIGATION
                </span>
                Every open case
              </>
            )}
          </h2>
          <p className="font-sans text-sm text-muted max-w-xl leading-snug">
            {caseFile
              ? board.sealed
                ? "This case is sealed at your clearance."
                : caseFile.summary
              : current.startsWith("game:")
                ? "The most connected files from this game. Red string joins files that mention each other."
                : "Each case folder is pinned with its key files. Open a folder to see its leads and theories."}
          </p>
        </div>

        <div
          ref={viewportRef}
          className={`corkboard ${panning ? "is-panning" : ""}`}
          onPointerDown={board.sealed ? undefined : onPointerDown}
          onPointerMove={board.sealed ? undefined : onPointerMove}
          onPointerUp={board.sealed ? undefined : onPointerUp}
          onPointerCancel={board.sealed ? undefined : onPointerUp}
          aria-describedby="board-help"
        >
          {board.sealed ? (
            <div className="absolute inset-0 flex items-center justify-center p-6">
              <div className="folder-card relative p-6 max-w-sm text-center">
                <Stamp kind="SEALED" className="text-3xl mb-3" tilt={-6} />
                <p className="font-sans text-sm text-ink-soft">
                  Raise your clearance to {clearanceTitle(caseFile?.level ?? 2)} with the badge at the top to open this
                  case.
                </p>
              </div>
            </div>
          ) : (
            <div
              className="absolute left-0 top-0 origin-top-left"
              style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}
            >
              <svg aria-hidden="true" className="absolute left-0 top-0 overflow-visible" width="1" height="1">
                {board.strings.map((s) => {
                  const a = positions[s.from];
                  const b = positions[s.to];
                  if (!a || !b) return null;
                  const sag = Math.min(70, Math.hypot(b.x - a.x, b.y - a.y) * 0.09);
                  const d = `M ${a.x} ${a.y} Q ${(a.x + b.x) / 2} ${(a.y + b.y) / 2 + sag} ${b.x} ${b.y}`;
                  const on = lit?.has(s.from) && lit.has(s.to) && (s.from === focus || s.to === focus);
                  const fromPin = pinById.get(s.from);
                  const dashed = fromPin?.kind === "note" && fromPin.note.kind === "theory";
                  const state = lit ? (on ? "is-lit" : "is-dim") : "";
                  return (
                    <g key={`${s.from}|${s.to}`} className={state}>
                      <path d={d} className="board-string-shadow" transform="translate(2 4)" />
                      <path d={d} className={`board-string ${dashed ? "is-theory" : ""}`} />
                    </g>
                  );
                })}
              </svg>

              {board.pins.map((pin) => {
                const at = positions[pin.id];
                if (!at) return null;
                const { w } = PIN_SIZE[pin.kind];
                const state = lit ? (lit.has(pin.id) ? "is-lit" : "is-dim") : "";
                const dragging = live?.id === pin.id ? "is-dragging" : "";
                const common = {
                  className: `board-pin ${state} ${dragging}`,
                  style: { left: at.x - w / 2, top: at.y - 12, width: w, rotate: `${tilt(pin.id, 3)}deg` },
                  onPointerEnter: () => setFocus(pin.id),
                  onPointerLeave: () => setFocus((f) => (f === pin.id ? null : f)),
                  onFocus: () => setFocus(pin.id),
                  onBlur: () => setFocus((f) => (f === pin.id ? null : f)),
                  onKeyDown: (e: ReactKeyboardEvent) => onPinKey(e, pin.id),
                };

                if (pin.kind === "entry") {
                  const classified = isClassified(pin.card, clearance);
                  return (
                    <button
                      key={pin.id}
                      type="button"
                      data-pin={pin.id}
                      {...common}
                      onClick={() => activate(pin)}
                      aria-label={
                        classified
                          ? `Classified file ${fileNumber(pin.id)}`
                          : `${pin.card.name}, ${SECTION[pin.card.category]}`
                      }
                    >
                      <span aria-hidden="true" className="pushpin" />
                      <span className="polaroid block">
                        <span className="block h-[118px] bg-ink overflow-hidden flex items-center justify-center">
                          {classified ? (
                            <span className="font-mono text-[10px] text-paper/80 uppercase tracking-widest">
                              withheld
                            </span>
                          ) : (
                            <FeedImage key={pin.card.image} src={pin.card.image} alt="" width={256} className="p-1" />
                          )}
                        </span>
                        <span className="block font-mono text-[8px] uppercase tracking-[0.18em] text-ink-soft mt-1.5">
                          {SECTION[pin.card.category]} · {fileNumber(pin.id)}
                        </span>
                        <span className="block font-display text-[13px] leading-tight text-ink line-clamp-2">
                          {classified ? <RedactedTerm text={pin.card.name} /> : pin.card.name}
                        </span>
                      </span>
                    </button>
                  );
                }

                if (pin.kind === "case") {
                  const open = pin.file.level <= clearance;
                  return (
                    <button
                      key={pin.id}
                      type="button"
                      data-pin={pin.id}
                      {...common}
                      onClick={() => activate(pin)}
                      aria-label={`Open case ${pin.file.number}: ${pin.file.title}`}
                    >
                      <span aria-hidden="true" className="pushpin" />
                      <span className="folder-card block p-3 pt-3.5 h-[136px] rounded-[2px] relative overflow-hidden">
                        <span className="block font-mono text-[9px] uppercase tracking-[0.2em] text-ink-soft">
                          Case {pin.file.number}
                        </span>
                        <span className="block font-display text-[15px] leading-tight text-ink mt-1 line-clamp-3">
                          {pin.file.title}
                        </span>
                        <span className="block font-mono text-[9px] uppercase tracking-widest text-ink-soft mt-1.5">
                          {pin.file.notes.length} notes · {pin.file.entries.length} files
                        </span>
                        <Stamp
                          kind={open ? "UNSOLVED" : "SEALED"}
                          className="absolute bottom-2 right-2 text-base"
                          tilt={-10}
                        />
                      </span>
                    </button>
                  );
                }

                const { note, sealed } = pin;
                return (
                  <div
                    key={pin.id}
                    data-pin={pin.id}
                    role="note"
                    tabIndex={0}
                    {...common}
                    aria-label={sealed ? `Note sealed at your clearance` : undefined}
                  >
                    <span aria-hidden="true" className="pushpin" />
                    <span className={`sticky-note block ${note.kind === "theory" ? "sticky-pink" : ""}`}>
                      <span className="block font-mono text-[9px] uppercase tracking-[0.2em] text-ink-soft mb-1">
                        {note.kind === "theory" ? "Theory?" : "Lead"}
                      </span>
                      {sealed ? (
                        <span className="block">
                          <span aria-hidden="true" className="flex flex-col gap-1.5 py-1">
                            <span className="redaction-bar h-[0.9em] w-[92%]" />
                            <span className="redaction-bar h-[0.9em] w-[80%]" />
                            <span className="redaction-bar h-[0.9em] w-[55%]" />
                          </span>
                          <span className="block font-mono text-[9px] uppercase tracking-widest text-ink-soft mt-1">
                            Needs {clearanceTitle(note.level)} clearance
                          </span>
                        </span>
                      ) : (
                        <span className="block font-hand text-[19px] leading-[1.1] text-ink">
                          <Secretive text={note.text} clearance={clearance} />
                        </span>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <p id="board-help" className="mt-2 font-mono text-[10px] uppercase tracking-[0.14em] text-muted px-1">
          Drag pins to rearrange · drag the cork to move around · scroll or pinch to zoom · arrow keys move a focused
          pin
        </p>

        {/* The same board as a list, for screen readers and small screens. */}
        {!board.sealed && (
          <details className="mt-4 max-w-3xl bg-panel border border-hairline rounded-[3px] px-4 py-3">
            <summary className="cursor-pointer font-mono text-xs uppercase tracking-[0.14em] text-parchment">
              Read the board as a list ({board.strings.length} strings)
            </summary>
            {caseFile && (
              <ul className="mt-3 space-y-2">
                {caseFile.notes.map((note) => (
                  <li key={note.id} className="font-sans text-sm text-parchment leading-snug">
                    <span className="font-mono text-[10px] uppercase tracking-widest text-marquee mr-2">
                      {note.kind === "theory" ? "Theory" : "Lead"}
                    </span>
                    {note.level > clearance ? (
                      <span className="text-muted">Sealed until {clearanceTitle(note.level)} clearance.</span>
                    ) : (
                      <Secretive text={note.text} clearance={clearance} />
                    )}
                  </li>
                ))}
              </ul>
            )}
            <ul className="mt-3 space-y-1">
              {board.strings
                .filter((s) => s.kind !== "note")
                .map((s) => (
                  <li key={`${s.from}|${s.to}`} className="font-sans text-sm text-muted">
                    <StringEnd
                      id={s.from}
                      pin={pinById.get(s.from)}
                      label={label(s.from)}
                      onOpen={onOpen}
                      onThread={onThread}
                    />
                    <span aria-hidden="true" className="text-signal mx-2">
                      ~~~
                    </span>
                    <span className="sr-only"> is tied to </span>
                    <StringEnd
                      id={s.to}
                      pin={pinById.get(s.to)}
                      label={label(s.to)}
                      onOpen={onOpen}
                      onThread={onThread}
                    />
                  </li>
                ))}
            </ul>
          </details>
        )}
      </div>
    </section>
  );
}

type EndProps = {
  id: string;
  pin?: Pin;
  label: string;
  onOpen: (id: string) => void;
  onThread: (thread: string) => void;
};

function StringEnd({ id, pin, label, onOpen, onThread }: EndProps) {
  if (!pin || pin.kind === "note") return <span>{label}</span>;
  return (
    <button
      type="button"
      onClick={() => (pin.kind === "case" ? onThread(id) : onOpen(id))}
      className="cursor-pointer text-parchment underline decoration-dotted underline-offset-2 hover:text-marquee focus-visible:outline-2 focus-visible:outline-amber"
    >
      {label}
    </button>
  );
}
