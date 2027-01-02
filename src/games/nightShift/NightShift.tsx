import { Lock, Radio, TriangleAlert, Volume1, Zap } from "lucide-react";
import { type ComponentType, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import FeedImage from "@/components/FeedImage";
import { useArchive } from "@/hooks/useArchive";
import { useStored } from "@/hooks/useStored";
import { backdropFor } from "@/lib/backdrops";
import { isClassified } from "@/lib/clearance";
import { preloadImages } from "@/lib/lore";
import type { LoreCardData } from "@/types/lore";
import GameBar from "../GameBar";
import { HighScoreBoard, PlaceNews } from "../HighScores";
import LedText from "../LedText";
import { shuffle } from "../random";
import { sounds, unlock } from "../sound";
import type { GameProps } from "../types";
import { useSound } from "../useSound";
import {
  BOOST_COST,
  LURE_COST,
  MAX_BOOSTS,
  NIGHTS,
  PUSH_BACK,
  QUESTIONS,
  ROOMS,
  SHIFTS,
  clockAt,
  dealNight,
  pointsFor,
  type Progress,
  type Question,
} from "./rules";
import { ALL_SCENES, CAUGHT_BY, type SceneId } from "./scenes";

const PROMPTS: Record<Question["type"], string> = {
  camera: "Who is on camera?",
  closeup: "The camera is stuck zoomed in. Who is it?",
  file: "The name is blacked out. Whose file is this?",
  debut: "Where was this one first seen?",
};
const BLUR = [26, 13, 5]; // px, one step per signal boost
const ZOOM = [4.2, 2.6, 1.6];
// Sizes the daily refresh has already made on Vercel; zooming in needs the big one.
const feedWidth = (type?: Question["type"]) => (type === "closeup" ? 1000 : 440);

type Ending = "clear" | "caught" | "blackout";
type Shift = {
  night: number;
  training: boolean;
  questions: Question[];
  index: number;
  power: number; // %
  room: number; // where the animatronic is, in ROOMS
  score: number;
  streak: number;
  // This question.
  boosts: number;
  ruledOut: string[];
  picked: string | null;
  gained: number;
  startedAt: number; // ms of play
  played: number;
  log: boolean[];
  ending: Ending | null;
};

// Only people who play with jumpscares on download it. If that fails, there's no scare.
type Scare = { default: ComponentType<{ scenes: SceneId[]; play: SceneId | "all" | null; onDone: () => void }> };
const loadJumpscare = (): Promise<Scare> =>
  import("./Jumpscare").catch(() => ({
    default: function NoScare({ onDone }: { onDone: () => void }) {
      useEffect(onDone, [onDone]);
      return null;
    },
  }));
const Jumpscare = lazy(loadJumpscare);
// What could get you on each night: the one on the prowl, or the dark.
const SCARES_BY_NIGHT = CAUGHT_BY.map((id): SceneId[] => [id, "lights-out"]);

type Props = GameProps & { cards: LoreCardData[] };

export default function NightShift({ active, scores, onBack, onOpen, cards }: Props) {
  const { clearance } = useArchive();
  const characters = useMemo(
    () => cards.filter((c) => c.category === "character" && c.image && !isClassified(c, clearance)),
    [cards, clearance]
  );
  const [progress, setProgress] = useStored<Progress>("nightShift", { unlocked: 1, best: {} });
  const [training, setTraining] = useState(false);
  const [shift, setShift] = useState<Shift | null>(null);
  const [scare, setScare] = useState<SceneId[] | null>(null); // waiting out of sight until a night is lost
  const endScare = useCallback(() => setScare(null), []);
  const [scares, setScares] = useStored("jumpscares", true);
  const [muted, setMuted] = useSound();
  const nextButton = useRef<HTMLButtonElement>(null);

  // Downloaded while the nights are on screen, so it's there when one starts.
  useEffect(() => {
    if (scares) void loadJumpscare();
  }, [scares]);

  const stalkerOf = useCallback(
    (night: number) => cards.find((c) => c.id === SHIFTS[night - 1].stalker),
    [cards]
  );

  const question = shift?.questions[shift.index];
  const answered = !!shift?.picked;
  const running = active && !!shift && !shift.ending && !answered;

  function clockIn(night: number) {
    unlock();
    setScare(scares && !training ? SCARES_BY_NIGHT[night - 1] : null);
    setShift({
      night,
      training,
      questions: dealNight(characters, night, clearance),
      index: 0,
      power: 100,
      room: 0,
      score: 0,
      streak: 0,
      boosts: 0,
      ruledOut: [],
      picked: null,
      gained: 0,
      startedAt: 0,
      played: 0,
      log: [],
      ending: null,
    });
    window.scrollTo({ top: 0 });
  }

  function leaveShift() {
    setScare(null);
    setShift(null);
  }
  function watchAll() {
    unlock();
    setScare(ALL_SCENES);
  }

  // The power runs down while a question is waiting. Answers, an opened file
  // and a hidden tab all stop it.
  const drain = shift && !shift.training ? SHIFTS[shift.night - 1].drain : 0;
  useEffect(() => {
    if (!running) return;
    const TICK = 200;
    const id = setInterval(() => {
      if (document.hidden) return;
      setShift((s) => {
        if (!s || s.picked || s.ending) return s;
        const power = Math.max(0, s.power - (drain * TICK) / 1000);
        return { ...s, power, played: s.played + TICK, ending: power === 0 ? "blackout" : null };
      });
    }, TICK);
    return () => clearInterval(id);
  }, [running, drain]);

  const ending = shift?.ending;
  useEffect(() => {
    if (ending === "clear") setScare(null);
    else if (ending === "blackout" && !scare) sounds.powerDown();
    // Only when a shift ends, not when the scare does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ending]);

  // However a shift ends, its score counts.
  const { report } = scores;
  const finalScore = shift?.ending && !shift.training ? shift.score : 0;
  useEffect(() => {
    if (!finalScore) return;
    setProgress((p) => ({ ...p, top: Math.max(p.top ?? 0, finalScore) }));
    report("night-shift", finalScore);
  }, [finalScore, report, setProgress]);

  // The next picture should be there when its question comes up.
  const upcoming = shift?.questions[shift.index + 1];
  useEffect(() => preloadImages([upcoming?.about.image], feedWidth(upcoming?.type)), [upcoming]);

  useEffect(() => {
    if (answered) nextButton.current?.focus({ preventScroll: true });
  }, [answered]);

  function boost() {
    if (!shift || !question || answered || !canBoost) return;
    sounds.tool();
    setShift({ ...shift, boosts: shift.boosts + 1, power: shift.training ? shift.power : shift.power - BOOST_COST });
  }
  function lure() {
    if (!shift || !question || answered || !canLure) return;
    sounds.hello();
    const wrong = question.options.filter((o) => o.id !== question.answer);
    setShift({
      ...shift,
      ruledOut: shuffle(wrong).slice(0, 2).map((o) => o.id),
      power: shift.training ? shift.power : shift.power - LURE_COST,
    });
  }
  function pick(id: string) {
    if (!shift || !question || answered || shift.ruledOut.includes(id)) return;
    const right = id === question.answer;
    const log = [...shift.log, right];
    if (right) {
      const streak = shift.streak + 1;
      const gained = pointsFor({
        night: shift.night,
        boosts: shift.boosts,
        lured: shift.ruledOut.length > 0,
        seconds: (shift.played - shift.startedAt) / 1000,
        streak: shift.streak,
      });
      sounds.right();
      const room = streak % PUSH_BACK === 0 ? Math.max(0, shift.room - 1) : shift.room;
      setShift({ ...shift, picked: id, log, streak, gained, score: shift.score + gained, room });
    } else {
      const room = shift.training ? 0 : shift.room + 1;
      const caught = room === ROOMS.length - 1;
      if (!caught || !scare) sounds.wrong();
      setShift({ ...shift, picked: id, log, streak: 0, gained: 0, room, ending: caught ? "caught" : null });
    }
  }
  function next() {
    if (!shift || !answered) return;
    if (shift.index + 1 === shift.questions.length) {
      const score = shift.score + (shift.training ? 0 : Math.round(shift.power * 3));
      sounds.win();
      setShift({ ...shift, score, ending: "clear" });
      if (!shift.training) {
        setProgress((p) => ({
          ...p,
          unlocked: Math.max(p.unlocked, Math.min(NIGHTS, shift.night + 1)),
          best: { ...p.best, [shift.night]: Math.max(p.best[shift.night] ?? 0, score) },
        }));
      }
      return;
    }
    setShift({ ...shift, index: shift.index + 1, boosts: 0, ruledOut: [], picked: null, gained: 0, startedAt: shift.played });
  }

  const maxBoosts = question?.type === "debut" ? 0 : question?.type === "file" ? question.clues.length - 1 : MAX_BOOSTS;
  const canBoost = !!shift && shift.boosts < maxBoosts && (shift.training || shift.power > BOOST_COST);
  const canLure = !!shift && shift.ruledOut.length === 0 && (shift.training || shift.power > LURE_COST);

  const actions = useRef({ pick, boost, lure });
  useEffect(() => {
    actions.current = { pick, boost, lure };
  });
  const options = question?.options;
  useEffect(() => {
    if (!running || !options) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const option = options[Number(e.key) - 1];
      if (option) actions.current.pick(option.id);
      else if (e.key.toLowerCase() === "b") actions.current.boost();
      else if (e.key.toLowerCase() === "l") actions.current.lure();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [running, options]);

  const stalker = shift ? stalkerOf(shift.night) : undefined;
  const top = scores.top["night-shift"] ?? [];

  let body;
  if (!shift) {
    body = (
      <div className="w-full max-w-5xl mx-auto p-4 sm:p-7 flex flex-col gap-6">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl">Survive from midnight to 6 AM</h2>
          <p className="mt-2 text-muted">
            Name what the cameras and files show you. The power drains while you think, and every wrong answer brings the animatronic one room closer. {PUSH_BACK} right
            answers in a row send it back.
          </p>
        </div>
        <div role="note" className="scare-warning max-w-2xl">
          <TriangleAlert aria-hidden="true" className="w-7 h-7 shrink-0 text-amber" />
          <div>
            <p className="font-display text-lg leading-tight">Warning: this game has jumpscares</p>
            <p className="mt-1 text-sm text-muted">The moment you lose a night, one of our own animatronics jumps at the screen with a loud scream. Some scenes have flickering lights and static.</p>
            <label className="mt-3 flex items-center gap-3 font-mono text-sm cursor-pointer w-fit">
              <input type="checkbox" checked={scares} onChange={(e) => setScares(e.target.checked)} className="w-5 h-5 shrink-0 accent-marquee" />
              Jumpscares on
            </label>
            <button type="button" onClick={watchAll} className="game-link text-sm mt-3">
              Watch all six jumpscares
            </button>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {SHIFTS.map(({ name }, i) => {
            const night = i + 1;
            const locked = night > progress.unlocked && !training;
            const card = stalkerOf(night);
            return (
              <button
                key={night}
                type="button"
                disabled={locked || characters.length < QUESTIONS}
                onClick={() => clockIn(night)}
                className="night-card"
              >
                <span className={`relative block aspect-[4/3] overflow-hidden rounded-sm ${locked ? "bg-hairline" : "bg-void"}`}>
                  {card && (
                    <span className={`block w-full h-full ${locked ? "brightness-0" : ""}`}>
                      <FeedImage src={card.image} alt="" width={300} backdrop={locked ? undefined : backdropFor(card)} />
                    </span>
                  )}
                  {locked && <Lock aria-hidden="true" className="absolute inset-0 m-auto w-6 h-6 text-muted" />}
                </span>
                <span className="font-display text-xl leading-none mt-1">Night {night}</span>
                <span className="font-mono text-[11px] text-muted">
                  {locked ? `Survive night ${i} first` : progress.best[night] ? `Best ${progress.best[night]}` : `${name} is out`}
                </span>
              </button>
            );
          })}
        </div>
        <label className="flex items-center gap-3 font-mono text-sm cursor-pointer w-fit">
          <input type="checkbox" checked={training} onChange={(e) => setTraining(e.target.checked)} className="w-5 h-5 shrink-0 accent-marquee" />
          <span>
            Training
            <span className="block text-xs text-muted">Any night, no power drain, nothing comes for you. Scores don't count.</span>
          </span>
        </label>
        {scores.enabled && <HighScoreBoard scores={top} className="w-full max-w-xs" />}
      </div>
    );
  } else if (shift.ending) {
    const missed = shift.questions.filter((_, i) => shift.log[i] === false);
    const right = shift.log.filter(Boolean).length;
    const text = {
      clear: ["6:00 AM", shift.training ? "Training done." : shift.night < NIGHTS ? `Night ${shift.night + 1} is open.` : "You survived every night."],
      caught: ["Caught", `${SHIFTS[shift.night - 1].name} reached your office at ${clockAt(shift.index)} AM.${question ? ` The answer was ${question.options.find((o) => o.id === question.answer)?.label}.` : ""}`],
      blackout: ["Power out", `The lights went at ${clockAt(shift.index)} AM. Think faster, or boost less.`],
    }[shift.ending];
    body = (
      <div className="w-full max-w-xl mx-auto p-4 sm:p-7 flex flex-col gap-5">
        <div role="status">
          <h2 className="font-display text-4xl">{text[0]}</h2>
          <p className="mt-1 text-muted">{text[1]}</p>
        </div>
        <div className="led-board flex items-end justify-around gap-4">
          <div>
            <p className="led-board-label">Score</p>
            <LedText text={String(shift.score).padStart(4, "0")} className="h-10 mt-1.5 text-led" />
          </div>
          <div>
            <p className="led-board-label">Right</p>
            <LedText text={`${String(right).padStart(2)}/${shift.questions.length}`} className="h-10 mt-1.5 text-amber" />
          </div>
        </div>
        {!shift.training && <PlaceNews scores={top} score={shift.score} />}
        {missed.length > 0 && (
          <div>
            <h3 className="font-display text-lg">Files to study</h3>
            <ul className="mt-2 grid grid-cols-3 sm:grid-cols-4 gap-2">
              {missed.map(({ about }) => (
                <li key={about.id}>
                  <button type="button" onClick={() => onOpen(about.id)} className="night-card w-full">
                    <span className="block aspect-square overflow-hidden rounded-sm">
                      <FeedImage src={about.image} alt="" width={300} backdrop={backdropFor(about)} />
                    </span>
                    <span className="text-xs leading-tight">{about.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {shift.ending === "clear" && shift.night < NIGHTS ? (
            <button type="button" onClick={() => clockIn(shift.night + 1)} className="game-button is-main">
              Start night {shift.night + 1}
            </button>
          ) : (
            <button type="button" onClick={() => clockIn(shift.night)} className="game-button is-main">
              Try night {shift.night} again
            </button>
          )}
          <button type="button" onClick={leaveShift} className="game-button">
            All nights
          </button>
        </div>
        {scores.enabled && !shift.training && <HighScoreBoard scores={top} />}
      </div>
    );
  } else if (question) {
    const { about, type } = question;
    const low = shift.power < 25 && !shift.training;
    const view = answered
      ? {}
      : type === "camera"
        ? { filter: `blur(${BLUR[shift.boosts]}px) grayscale(1)` }
        : type === "closeup"
          ? { transform: `scale(${ZOOM[shift.boosts]})`, transformOrigin: `${question.focus[0]}% ${question.focus[1]}%` }
          : {};
    body = (
      <div className="w-full max-w-5xl mx-auto p-3 sm:p-6 flex flex-col gap-3">
        <div className="led-board flex items-center justify-between gap-3">
          <LedText text={clockAt(shift.index).padStart(5)} label={`${clockAt(shift.index)} AM`} className="h-8 sm:h-10 text-led" />
          <div className="text-center">
            <p className="led-board-label">Streak</p>
            <LedText text={String(shift.streak).padStart(2)} className="h-5 mt-1 mx-auto text-crt" />
          </div>
          <div className="text-right">
            <p className="led-board-label">Score</p>
            <LedText text={String(shift.score).padStart(4, "0")} className="h-5 mt-1 text-amber" />
          </div>
        </div>

        {!shift.training && (
          <div className="grid sm:grid-cols-[2fr_3fr] gap-3 sm:items-center">
            <div className="flex items-center gap-2">
              <Zap aria-hidden="true" className={`w-4 h-4 shrink-0 ${low ? "text-led" : "text-marquee"}`} />
              <div
                role="meter"
                aria-label="Power left"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.ceil(shift.power)}
                className="flex-1 h-3 bg-panel-raised rounded-[2px] overflow-hidden"
              >
                <div
                  className={`h-full origin-left transition-transform duration-200 ease-linear ${low ? "bg-led" : "bg-marquee"}`}
                  style={{ transform: `scaleX(${shift.power / 100})` }}
                />
              </div>
              <span className="w-10 text-right font-mono text-xs tabular-nums">{Math.ceil(shift.power)}%</span>
            </div>
            <ol aria-label={`${SHIFTS[shift.night - 1].name} is at: ${ROOMS[shift.room]}`} className="room-track">
              {ROOMS.map((room, i) => (
                <li key={room} data-here={i === shift.room || undefined} data-danger={i >= 2 || undefined}>
                  {i === shift.room && stalker && (
                    <span className="room-face">
                      <FeedImage src={stalker.image} alt="" width={200} eager />
                    </span>
                  )}
                  {room}
                </li>
              ))}
            </ol>
          </div>
        )}

        <div className="grid lg:grid-cols-[3fr_2fr] gap-3 lg:gap-6 lg:items-start">
          <div>
            <h2 className="font-display text-lg sm:text-xl mb-2">{PROMPTS[type]}</h2>
            {type === "file" && !answered ? (
              <div className="paper-grid text-ink rounded-sm p-3 sm:p-6 min-h-48 lg:min-h-80 flex flex-col gap-2 sm:gap-3 text-sm sm:text-base" aria-live="polite">
                {question.clues.slice(0, shift.boosts + 1).map((clue) => (
                  <p key={clue} className="sm:leading-relaxed">
                    {clue.split("█████").flatMap((part, i) => [
                      i > 0 && (
                        <span key={i} className="inline-block align-middle w-16 h-[1em] bg-ink rounded-[1px]">
                          <span className="sr-only">name blacked out</span>
                        </span>
                      ),
                      part,
                    ])}
                  </p>
                ))}
              </div>
            ) : (
              <div className="relative viewfinder aspect-[16/10] lg:aspect-[4/3] bg-panel border border-hairline rounded-sm overflow-hidden">
                <div key={shift.index} className="w-full h-full transition-transform duration-300" style={view}>
                  <FeedImage
                    src={about.image}
                    alt={answered || type === "debut" ? about.name : "Camera feed"}
                    width={feedWidth(type)}
                    className="p-4"
                    backdrop={answered || type === "debut" ? backdropFor(about) : undefined}
                    eager
                  />
                </div>
                {type === "debut" && (
                  <p className="absolute inset-x-0 bottom-0 z-[2] bg-void/80 px-3 py-1.5 font-display text-center">{about.name}</p>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3 lg:pt-9">
            <div className="grid grid-cols-2 lg:grid-cols-1 gap-2">
              {question.options.map((option, i) => {
                const right = answered && option.id === question.answer;
                const wrong = option.id === shift.picked && !right;
                const out = shift.ruledOut.includes(option.id);
                return (
                  <button
                    key={option.id}
                    type="button"
                    disabled={answered || out}
                    onClick={() => pick(option.id)}
                    className={`answer ${right ? "is-right" : ""} ${wrong ? "is-wrong" : ""} ${out ? "is-out" : ""}`}
                  >
                    <span aria-hidden="true" className="hidden pointer-fine:inline text-muted mr-2">
                      {i + 1}
                    </span>
                    {option.label}
                  </button>
                );
              })}
            </div>

            {answered ? (
              <div className="flex flex-col gap-3">
                <p role="status" className="font-mono text-sm">
                  {shift.gained > 0
                    ? `Right. +${shift.gained} points.${shift.streak % PUSH_BACK === 0 && !shift.training ? " It backs off." : ""}`
                    : `It was ${question.options.find((o) => o.id === question.answer)?.label}.${
                        shift.training ? "" : " It moves closer."
                      }`}
                </p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <button ref={nextButton} type="button" onClick={next} className="game-button is-main">
                    {shift.index + 1 === shift.questions.length ? "Finish the shift" : "Next"}
                  </button>
                  <button type="button" onClick={() => onOpen(about.id)} className="game-link text-sm">
                    Read this file
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={boost} disabled={!canBoost} className="game-tool" title="Keyboard: B">
                  <Radio aria-hidden="true" className="w-4 h-4 shrink-0" />
                  <span>
                    {type === "file" ? "Read more" : "Boost signal"}
                    <small>{shift.training ? "-25 points" : `-${BOOST_COST}% power, -25 points`}</small>
                  </span>
                </button>
                <button type="button" onClick={lure} disabled={!canLure} className="game-tool" title="Keyboard: L">
                  <Volume1 aria-hidden="true" className="w-4 h-4 shrink-0" />
                  <span>
                    Audio lure
                    <small>{shift.training ? "Rules out two" : `Rules out two, -${LURE_COST}%`}</small>
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col">
      <GameBar
        title={shift && !shift.ending ? `Night ${shift.night}${shift.training ? " (training)" : ""}` : "Night shift quiz"}
        onBack={onBack}
        muted={muted}
        onMuted={setMuted}
      >
        {shift && !shift.ending && (
          <button type="button" onClick={leaveShift} className="game-link text-xs px-2 py-2">
            Quit shift
          </button>
        )}
      </GameBar>
      {body}
      {scare && (
        <Suspense fallback={(!shift || shift.ending) && <div className="jumpscare" />}>
          <Jumpscare scenes={scare} play={!shift ? "all" : shift.ending === "blackout" ? "lights-out" : shift.ending ? scare[0] : null} onDone={endScare} />
        </Suspense>
      )}
    </div>
  );
}
