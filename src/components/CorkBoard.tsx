import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from "react";
import { ChevronLeft, ChevronRight, List, Maximize, Minus, Pin as PinIcon, Plus, RotateCcw } from "lucide-react";
import { useArchive } from "@/hooks/useArchive";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useStored } from "@/hooks/useStored";
import { backdropFor } from "@/lib/backdrops";
import {
  boardBounds,
  buildBoard,
  layoutBoard,
  mentionGraph,
  PIN_SIZE,
  threadsFor,
  type Board,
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

const MIN_ZOOM = 0.2;
const MAX_ZOOM = 2.2;
const clampZoom = (k: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, k));
// Below this the small print can't be read, so pins show only a large name.
const FAR_ZOOM = 0.6;
// A new board never opens smaller than this; the rest is a drag away.
const OPENING_ZOOM = 0.4;
// How far a press can wander, in screen pixels, and still count as a click.
const CLICK_SLOP = 6;
// How long a finger rests on a pin before it picks the pin up.
const HOLD_MS = 320;

type View = { x: number; y: number; k: number };

type Drag =
  | { kind: "pan"; pointer: number; startX: number; startY: number; view: View; moved: boolean }
  | { kind: "pin"; pointer: number; id: string; startX: number; startY: number; origin: Point; moved: boolean }
  | { kind: "pinch"; distance: number; mid: Point; view: View };

type Props = {
  cards: LoreCardData[];
  index: LoreIndex;
  games: string[];
  thread: string;
  onThread: (thread: string) => void;
  onOpen: (id: string) => void;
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

// What the pin shows. Memoized apart from its position, so moving or lighting
// up a pin doesn't redraw its picture and text.
const PinFace = memo(function PinFace({ pin, clearance }: { pin: Pin; clearance: Clearance }) {
  if (pin.kind === "entry") {
    const { card } = pin;
    const classified = isClassified(card, clearance);
    return (
      <span className="polaroid block">
        <span className="h-[118px] bg-ink overflow-hidden flex items-center justify-center">
          {classified ? (
            <span className="font-mono text-[10px] text-paper/80 uppercase tracking-widest">withheld</span>
          ) : (
            <FeedImage
              key={card.image}
              src={card.image}
              alt=""
              width={256}
              className="p-1"
              backdrop={backdropFor(card)}
            />
          )}
        </span>
        <span className="pin-small block font-mono text-[8px] uppercase tracking-[0.18em] text-ink-soft mt-1.5">
          {SECTION[card.category]} · {fileNumber(pin.id)}
        </span>
        <span className="pin-name font-display text-[13px] leading-tight text-ink line-clamp-3">
          {classified ? <RedactedTerm text={card.name} /> : card.name}
        </span>
      </span>
    );
  }

  if (pin.kind === "case") {
    const { file } = pin;
    return (
      <span className="folder-card block p-3 pt-3.5 h-[136px] rounded-[2px] relative overflow-hidden">
        <span className="pin-small block font-mono text-[9px] uppercase tracking-[0.2em] text-ink-soft">
          Case {file.number}
        </span>
        <span className="pin-name font-display text-[15px] leading-tight text-ink mt-1 line-clamp-3">
          {file.title}
        </span>
        <span className="pin-small block font-mono text-[9px] uppercase tracking-widest text-ink-soft mt-1.5">
          {file.notes.length} notes · {file.entries.length} files
        </span>
        <span className="pin-small">
          <Stamp
            kind={file.level <= clearance ? "UNSOLVED" : "SEALED"}
            className="absolute bottom-2 right-2 text-base"
            tilt={-10}
          />
        </span>
      </span>
    );
  }

  const { note, sealed } = pin;
  return (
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
  );
});

type PinViewProps = {
  pin: Pin;
  x: number;
  y: number;
  state: string; // is-lit, is-dim, is-dragging
  clearance: Clearance;
  onActivate: (pin: Pin) => void;
  onFocusPin: (id: string, on: boolean) => void;
  onKey: (e: ReactKeyboardEvent, id: string) => void;
};

const PinView = memo(function PinView({ pin, x, y, state, clearance, onActivate, onFocusPin, onKey }: PinViewProps) {
  const { w } = PIN_SIZE[pin.kind];
  const common = {
    "data-pin": pin.id,
    className: `board-pin ${state}`,
    style: { left: x - w / 2, top: y - 12, width: w, rotate: `${tilt(pin.id, 3)}deg` },
    // A finger passing over pins while it pans shouldn't light them up.
    onPointerEnter: (e: ReactPointerEvent) => e.pointerType === "mouse" && onFocusPin(pin.id, true),
    onPointerLeave: (e: ReactPointerEvent) => e.pointerType === "mouse" && onFocusPin(pin.id, false),
    onFocus: () => onFocusPin(pin.id, true),
    onBlur: () => onFocusPin(pin.id, false),
    onKeyDown: (e: ReactKeyboardEvent) => onKey(e, pin.id),
  };
  const face = (
    <>
      <span aria-hidden="true" className="pushpin" />
      <PinFace pin={pin} clearance={clearance} />
    </>
  );
  if (pin.kind === "note") {
    return (
      <div role="note" tabIndex={0} {...common} onClick={() => onActivate(pin)} aria-label={pin.sealed ? "Note sealed at your clearance" : undefined}>
        {face}
      </div>
    );
  }
  let label;
  if (pin.kind === "case") label = `Open case ${pin.file.number}: ${pin.file.title}`;
  else if (isClassified(pin.card, clearance)) label = `Classified file ${fileNumber(pin.id)}`;
  else label = `${pin.card.name}, ${SECTION[pin.card.category]}`;
  return (
    <button type="button" {...common} onClick={() => onActivate(pin)} aria-label={label}>
      {face}
    </button>
  );
});

type StringViewProps = { ax: number; ay: number; bx: number; by: number; theory: boolean; state: string };

const StringView = memo(function StringView({ ax, ay, bx, by, theory, state }: StringViewProps) {
  const sag = Math.min(70, Math.hypot(bx - ax, by - ay) * 0.09);
  const d = `M ${ax} ${ay} Q ${(ax + bx) / 2} ${(ay + by) / 2 + sag} ${bx} ${by}`;
  return (
    <g className={state}>
      <path d={d} className="board-string-shadow" transform="translate(2 4)" />
      <path d={d} className={`board-string ${theory ? "is-theory" : ""}`} />
    </g>
  );
});

export default function CorkBoard({ cards, index, games, thread, onThread, onOpen }: Props) {
  const { clearance } = useArchive();
  const threads = useMemo(() => threadsFor(games), [games]);
  const current = threads.some((t) => t.value === thread) ? thread : "all";
  const position = threads.findIndex((t) => t.value === current);
  const [asList, setAsList] = useStored("caseBoardAsList", false);

  const graph = useMemo(() => mentionGraph(cards, index), [cards, index]);
  const board = useMemo(() => buildBoard(current, cards, graph, clearance), [current, cards, graph, clearance]);
  // A phone held upright gets a narrow, long board, so pins are drawn larger.
  const tall = useMediaQuery("(max-width: 767px) and (orientation: portrait)");
  // Laid out with every string in place, so pins don't jump around when the
  // clearance changes (and the layout gives nothing away).
  const auto = useMemo(() => layoutBoard(buildBoard(current, cards, graph, 2), tall), [current, cards, graph, tall]);

  // Where the reader has dragged pins to, per board and shape.
  const layoutKey = tall ? `${current}|tall` : current;
  const [moved, setMoved] = useStored<Record<string, Record<string, Point>>>("caseBoardPins", {});
  const [live, setLive] = useState<{ id: string; at: Point } | null>(null);
  const settled = useMemo(() => ({ ...auto, ...moved[layoutKey] }), [auto, moved, layoutKey]);
  const at = (id: string): Point | undefined => (live?.id === id ? live.at : settled[id]);
  const movePin = useCallback(
    (id: string, to: Point) => setMoved((all) => ({ ...all, [layoutKey]: { ...all[layoutKey], [id]: to } })),
    [layoutKey, setMoved],
  );

  // ---- the camera: pan and zoom ----
  // Kept out of React: panning and zooming only change one transform, written
  // once a frame, so the pins aren't rendered again along the way.
  const viewportRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const view = useRef<View>({ x: 0, y: 0, k: 1 });
  const frame = useRef(0);
  const restTimer = useRef(0);
  // Once the reader has moved the camera, resizing leaves it alone.
  const steered = useRef(false);

  const look = useCallback((next: View, glide = false) => {
    view.current = next;
    canvasRef.current?.classList.toggle("is-gliding", glide);
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const { x, y, k } = view.current;
      canvas.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
      canvas.classList.toggle("is-far", k < FAR_ZOOM);
      // On its own layer while it moves; redrawn sharp once it rests.
      canvas.style.willChange = "transform";
      window.clearTimeout(restTimer.current);
      restTimer.current = window.setTimeout(() => (canvas.style.willChange = ""), 200);
    });
  }, []);
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
      window.clearTimeout(restTimer.current);
    },
    [],
  );

  const frameBoard = useCallback(
    (positions: Record<string, Point>, minZoom: number) => {
      const el = viewportRef.current;
      if (!el) return;
      const { minX, minY, maxX, maxY } = boardBounds(board, positions);
      const w = el.clientWidth;
      const h = el.clientHeight;
      const k = clampZoom(Math.max(minZoom, Math.min(w / (maxX - minX + 50), h / (maxY - minY + 50), 1.1)));
      const tooTall = (maxY - minY + 50) * k > h + 1;
      steered.current = false;
      look({
        k,
        x: w / 2 - k * ((minX + maxX) / 2),
        // Too big to show whole: start at the top.
        y: tooTall ? 25 * k - k * minY : h / 2 - k * ((minY + maxY) / 2),
      });
    },
    [board, look],
  );
  const openingView = useRef(() => {});
  openingView.current = () => frameBoard(settled, OPENING_ZOOM);

  // Frame each new board, and again when its space changes size (the menu
  // folding, a phone turning) unless the reader has already moved around.
  useLayoutEffect(() => openingView.current(), [layoutKey, board.sealed, asList]);
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => !steered.current && openingView.current());
    observer.observe(el);
    return () => observer.disconnect();
  }, [board.sealed, asList]);

  const zoomAt = useCallback(
    (sx: number, sy: number, factor: number) => {
      const v = view.current;
      const k = clampZoom(v.k * factor);
      steered.current = true;
      look({ k, x: sx - ((sx - v.x) / v.k) * k, y: sy - ((sy - v.y) / v.k) * k });
    },
    [look],
  );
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
  }, [zoomAt, board.sealed, asList]);

  // ---- dragging pins, panning and pinching ----
  const drag = useRef<Drag | null>(null);
  const pointers = useRef(new Map<number, Point>());
  const holdTimer = useRef(0);
  const suppressClick = useRef(false);
  useEffect(() => () => window.clearTimeout(holdTimer.current), []);

  const [hintSeen, setHintSeen] = useStored("caseBoardHintSeen", false);

  const local = (e: { clientX: number; clientY: number }): Point => {
    const rect = viewportRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  function onPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    const el = e.currentTarget;
    const start = local(e);
    pointers.current.set(e.pointerId, start);
    window.clearTimeout(holdTimer.current);

    if (pointers.current.size === 2) {
      // A second finger turns any drag into a pinch.
      const [a, b] = [...pointers.current.values()];
      drag.current = {
        kind: "pinch",
        distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
        mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        view: view.current,
      };
      for (const id of pointers.current.keys()) el.setPointerCapture(id);
      suppressClick.current = true;
      setLive(null);
      return;
    }
    suppressClick.current = false;
    const id = (e.target as HTMLElement).closest<HTMLElement>("[data-pin]")?.dataset.pin;
    const origin = id ? settled[id] : undefined;
    const pointer = e.pointerId;
    const base = { pointer, startX: start.x, startY: start.y, moved: false };
    if (id && origin && e.pointerType === "mouse") {
      drag.current = { kind: "pin", id, origin, ...base };
      return;
    }
    // A finger pans wherever it lands: on a small screen pins cover most of
    // the cork. Resting on a pin picks it up.
    drag.current = { kind: "pan", view: view.current, ...base };
    if (id && origin) {
      holdTimer.current = window.setTimeout(() => {
        const d = drag.current;
        const now = pointers.current.get(pointer);
        if (d?.kind !== "pan" || d.moved || !now) return;
        drag.current = { kind: "pin", id, origin, pointer, startX: now.x, startY: now.y, moved: true };
        suppressClick.current = true;
        el.setPointerCapture(pointer);
        navigator.vibrate?.(15);
        setLive({ id, at: origin });
      }, HOLD_MS);
    }
  }

  function onPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(e.pointerId)) return;
    const now = local(e);
    pointers.current.set(e.pointerId, now);
    const d = drag.current;
    if (!d) return;
    if (d.kind === "pinch") {
      const [a, b] = [...pointers.current.values()];
      if (!a || !b) return;
      const k = clampZoom(d.view.k * (Math.hypot(a.x - b.x, a.y - b.y) / d.distance));
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const wx = (d.mid.x - d.view.x) / d.view.k;
      const wy = (d.mid.y - d.view.y) / d.view.k;
      steered.current = true;
      look({ k, x: mid.x - wx * k, y: mid.y - wy * k });
      return;
    }
    if (d.pointer !== e.pointerId) return;
    const dx = now.x - d.startX;
    const dy = now.y - d.startY;
    if (!d.moved) {
      if (Math.hypot(dx, dy) < CLICK_SLOP) return;
      d.moved = true;
      window.clearTimeout(holdTimer.current);
      // Captured only now: capturing on press would send a pin's click to
      // the board instead.
      e.currentTarget.setPointerCapture(e.pointerId);
      e.currentTarget.classList.add("is-panning");
      suppressClick.current = true;
    }
    if (d.kind === "pan") {
      steered.current = true;
      look({ ...d.view, x: d.view.x + dx, y: d.view.y + dy });
      return;
    }
    const { k } = view.current;
    setLive({ id: d.id, at: { x: Math.round(d.origin.x + dx / k), y: Math.round(d.origin.y + dy / k) } });
  }

  function onPointerUp(e: ReactPointerEvent<HTMLDivElement>) {
    window.clearTimeout(holdTimer.current);
    pointers.current.delete(e.pointerId);
    const d = drag.current;
    if (d && (d.kind === "pinch" || d.moved) && !hintSeen) setHintSeen(true);
    if (d?.kind === "pin" && d.pointer === e.pointerId) {
      if (live) movePin(live.id, live.at);
      setLive(null);
    }
    if (pointers.current.size === 1 && d?.kind === "pinch") {
      // One finger lifted: carry on panning with the other.
      const [[pointer, p]] = [...pointers.current];
      drag.current = { kind: "pan", pointer, startX: p.x, startY: p.y, view: view.current, moved: true };
    } else if (pointers.current.size === 0) {
      drag.current = null;
      e.currentTarget.classList.remove("is-panning");
      // The browser fires a click after a drag that ends on a pin.
      window.setTimeout(() => (suppressClick.current = false), 0);
    }
  }

  function onDoubleClick(e: ReactMouseEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest("[data-pin]")) return;
    const p = local(e);
    zoomAt(p.x, p.y, 1.7);
  }

  // ---- what's lit up ----
  const [focus, setFocus] = useState<string | null>(null);
  const onFocusPin = useCallback(
    (id: string, on: boolean) => setFocus((f) => (on ? id : f === id ? null : f)),
    [],
  );
  const pinById = useMemo(() => new Map(board.pins.map((p) => [p.id, p])), [board.pins]);
  const lit = useMemo(() => {
    // The pin may belong to the board that was up before this one.
    if (!focus || !pinById.has(focus)) return null;
    const ids = new Set([focus]);
    for (const s of board.strings) {
      if (s.from === focus) ids.add(s.to);
      if (s.to === focus) ids.add(s.from);
    }
    return ids;
  }, [focus, board.strings, pinById]);

  const activate = useCallback(
    (pin: Pin) => {
      if (suppressClick.current) return;
      if (pin.kind === "entry") onOpen(pin.id);
      else if (pin.kind === "case") onThread(pin.id);
      else {
        // A note too small to read: bring it up close.
        const el = viewportRef.current;
        const p = settled[pin.id];
        if (!el || !p || view.current.k > 0.85) return;
        steered.current = true;
        look({ k: 1, x: el.clientWidth / 2 - p.x, y: el.clientHeight / 2 - p.y - PIN_SIZE.note.h / 2 }, true);
      }
    },
    [onOpen, onThread, settled, look],
  );

  // Arrow keys move the focused pin; Shift moves it further.
  const onPinKey = useCallback(
    (e: ReactKeyboardEvent, id: string) => {
      const step = e.shiftKey ? 80 : 20;
      const moves: Record<string, [number, number]> = {
        ArrowUp: [0, -step],
        ArrowDown: [0, step],
        ArrowLeft: [-step, 0],
        ArrowRight: [step, 0],
      };
      const move = moves[e.key];
      const from = settled[id];
      if (!move || !from) return;
      e.preventDefault();
      movePin(id, { x: from.x + move[0], y: from.y + move[1] });
    },
    [settled, movePin],
  );

  const rearranged = Object.keys(moved[layoutKey] ?? {}).length > 0;
  const untangle = () => {
    setMoved((all) => {
      const rest = { ...all };
      delete rest[layoutKey];
      return rest;
    });
    frameBoard(auto, OPENING_ZOOM);
  };

  const caseFile = board.caseFile;
  let summary = "Each case folder is pinned with its key files. Open a folder to see its leads and theories.";
  if (caseFile) summary = board.sealed ? "This case is sealed at your clearance." : caseFile.summary;
  else if (current.startsWith("game:"))
    summary = "The most connected files from this game. Red string joins files that mention each other.";

  return (
    <section aria-labelledby="board-title" className="flex-1 min-h-0 flex flex-col">
      <h1 id="board-title" className="sr-only">
        Case board: {threads[position]?.label}
      </h1>
      <div className="shrink-0 px-2 sm:px-4 pt-2 pb-2.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            className="board-tool"
            disabled={position <= 0}
            onClick={() => onThread(threads[position - 1].value)}
            aria-label="Previous board"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <select
            aria-label="Choose a board"
            value={current}
            onChange={(e) => onThread(e.target.value)}
            className="min-w-0 flex-1 sm:flex-none sm:w-96 h-10 bg-paper text-ink font-display text-base px-2 rounded-[2px] border border-ink/25 text-ellipsis focus:outline-none focus-visible:ring-2 focus-visible:ring-marquee cursor-pointer"
          >
            {(["cases", "games"] as const).map((group) => (
              <optgroup key={group} label={group === "cases" ? "Case files" : "Timeline, by game"}>
                {threads
                  .filter((t) => t.group === group)
                  .map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
          <button
            type="button"
            className="board-tool"
            disabled={position >= threads.length - 1}
            onClick={() => onThread(threads[position + 1].value)}
            aria-label="Next board"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          {!board.sealed && (
            <button
              type="button"
              className="board-tool ml-auto"
              onClick={() => setAsList(!asList)}
              aria-label={asList ? "Show as a board" : "Show as a list"}
            >
              {asList ? <PinIcon className="w-4 h-4" /> : <List className="w-4 h-4" />}
              <span className="hidden sm:inline">{asList ? "Board" : "List"}</span>
            </button>
          )}
        </div>
        <p className="font-sans text-xs sm:text-sm text-muted leading-snug mt-1.5 px-0.5">{summary}</p>
      </div>

      {asList && !board.sealed ? (
        <BoardList board={board} clearance={clearance} onOpen={onOpen} onThread={onThread} />
      ) : (
        <div className="relative flex-1 min-h-0">
          <div
            ref={viewportRef}
            className="corkboard"
            onPointerDown={board.sealed ? undefined : onPointerDown}
            onPointerMove={board.sealed ? undefined : onPointerMove}
            onPointerUp={board.sealed ? undefined : onPointerUp}
            onPointerCancel={board.sealed ? undefined : onPointerUp}
            onDoubleClick={board.sealed ? undefined : onDoubleClick}
            // The browser's own picture dragging would cut a pin's drag short.
            onDragStart={(e) => e.preventDefault()}
            // Resting a finger on a pin would otherwise open the browser's menu.
            onContextMenu={(e) => pointers.current.size > 0 && e.preventDefault()}
            aria-describedby="board-help"
          >
            {board.sealed ? (
              <div className="absolute inset-0 flex items-center justify-center p-6">
                <div className="folder-card relative p-6 max-w-sm text-center">
                  <Stamp kind="SEALED" className="text-3xl mb-3" tilt={-6} />
                  <p className="font-sans text-sm text-ink-soft">
                    Raise your clearance to {clearanceTitle(caseFile?.level ?? 2)} in the menu to open this case.
                  </p>
                </div>
              </div>
            ) : (
              <div ref={canvasRef} className="absolute left-0 top-0 origin-top-left">
                <svg aria-hidden="true" className="absolute left-0 top-0 overflow-visible" width="1" height="1">
                  {board.strings.map((s) => {
                    const a = at(s.from);
                    const b = at(s.to);
                    if (!a || !b) return null;
                    const from = pinById.get(s.from);
                    return (
                      <StringView
                        key={`${s.from}|${s.to}`}
                        ax={a.x}
                        ay={a.y}
                        bx={b.x}
                        by={b.y}
                        theory={from?.kind === "note" && from.note.kind === "theory"}
                        state={lit ? (s.from === focus || s.to === focus ? "is-lit" : "is-dim") : ""}
                      />
                    );
                  })}
                </svg>
                {board.pins.map((pin) => {
                  const p = at(pin.id);
                  return (
                    p && (
                      <PinView
                        key={pin.id}
                        pin={pin}
                        x={p.x}
                        y={p.y}
                        state={`${lit ? (lit.has(pin.id) ? "is-lit" : "is-dim") : ""} ${live?.id === pin.id ? "is-dragging" : ""}`}
                        clearance={clearance}
                        onActivate={activate}
                        onFocusPin={onFocusPin}
                        onKey={onPinKey}
                      />
                    )
                  );
                })}
              </div>
            )}
          </div>

          {!board.sealed && (
            <div className="absolute right-4 bottom-4 flex flex-col gap-1.5">
              {rearranged && (
                <button type="button" className="board-tool" onClick={untangle} aria-label="Put every pin back" title="Put every pin back">
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                className="board-tool"
                onClick={() => frameBoard(settled, 0)}
                aria-label="Show the whole board"
                title="Show the whole board"
              >
                <Maximize className="w-4 h-4" />
              </button>
              <button type="button" className="board-tool" onClick={() => zoomCentre(1.35)} aria-label="Zoom in" title="Zoom in">
                <Plus className="w-4 h-4" />
              </button>
              <button type="button" className="board-tool" onClick={() => zoomCentre(1 / 1.35)} aria-label="Zoom out" title="Zoom out">
                <Minus className="w-4 h-4" />
              </button>
            </div>
          )}
          {!board.sealed && (
            <p
              id="board-help"
              className={
                hintSeen
                  ? "sr-only"
                  : "absolute left-4 right-18 bottom-4 w-fit max-w-md pointer-events-none font-mono text-[11px] leading-snug text-parchment bg-void/85 rounded-[3px] px-3 py-2"
              }
            >
              <span className="pointer-coarse:hidden">
                Drag the cork to move around and scroll to zoom. Drag a pin, or use the arrow keys, to rearrange.
              </span>
              <span className="hidden pointer-coarse:inline">
                Drag to move around, pinch to zoom, tap a file to open it. Hold a pin to move it.
              </span>
            </p>
          )}
        </div>
      )}
    </section>
  );
}

// The same board to read down: the notes, then every file with what it's tied
// to. For small screens and screen readers.
function BoardList({
  board,
  clearance,
  onOpen,
  onThread,
}: {
  board: Board;
  clearance: Clearance;
  onOpen: (id: string) => void;
  onThread: (thread: string) => void;
}) {
  const pinById = new Map(board.pins.map((p) => [p.id, p]));
  const ties = new Map<string, string[]>();
  for (const s of board.strings) {
    if (s.kind === "note") continue;
    ties.set(s.from, [...(ties.get(s.from) ?? []), s.to]);
    ties.set(s.to, [...(ties.get(s.to) ?? []), s.from]);
  }
  const label = (pin: Pin) => {
    if (pin.kind === "entry")
      return isClassified(pin.card, clearance) ? `Classified file ${fileNumber(pin.id)}` : pin.card.name;
    return pin.kind === "case" ? `Case ${pin.file.number}: ${pin.file.title}` : "";
  };
  const link = (id: string) => {
    const pin = pinById.get(id);
    return pin && <PinLink id={id} pin={pin} label={label(pin)} onOpen={onOpen} onThread={onThread} />;
  };
  // On the full board, each case already lists its files.
  const shown = board.pins.filter((p) => (board.thread === "all" ? p.kind === "case" : p.kind === "entry"));

  return (
    <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 pb-8">
      <div className="max-w-3xl">
        {board.caseFile && (
          <ul className="mt-2 mb-6 space-y-3">
            {board.caseFile.notes.map((note) => (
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
        <ul className="divide-y divide-hairline">
          {shown.map((pin) => (
            <li key={pin.id} className="py-3 font-sans text-sm text-muted leading-relaxed">
              <span className="block text-base">{link(pin.id)}</span>
              {ties.has(pin.id) && (
                <span>
                  Tied to{" "}
                  {ties.get(pin.id)!.map((id, i) => (
                    <span key={id}>
                      {i > 0 && ", "}
                      {link(id)}
                    </span>
                  ))}
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

type PinLinkProps = {
  id: string;
  pin?: Pin;
  label: string;
  onOpen: (id: string) => void;
  onThread: (thread: string) => void;
};

function PinLink({ id, pin, label, onOpen, onThread }: PinLinkProps) {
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
