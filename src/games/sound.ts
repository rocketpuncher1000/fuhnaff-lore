// Game sounds, made on the spot with Web Audio so there's nothing to download.
// Browsers only allow sound after a tap or click, so call unlock() from one.

import { LIGHTS_OUT, MUSIC_BOX, SCENES, type SceneId } from "./nightShift/scenes";

let ctx: AudioContext | null = null;
let muted = false;
let out: GainNode | null = null; // where a jumpscare's sound goes, so skipping it can cut it off

export const setMuted = (value: boolean) => {
  muted = value;
};

export function unlock() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
  } catch {
    ctx = null; // no audio here: the games work without it
  }
}

type Tone = { from: number; to?: number; at?: number; length: number; type?: OscillatorType; gain?: number };

function tone({ from, to = from, at = 0, length, type = "square", gain = 0.08 }: Tone) {
  if (!ctx || muted) return;
  const start = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const level = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(to, start + length);
  level.gain.setValueAtTime(gain, start);
  level.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(level).connect(out ?? ctx.destination);
  osc.start(start);
  osc.stop(start + length);
}

function noise(length: number, cutoff: number, gain: number, at = 0, type: BiquadFilterType = "lowpass") {
  if (!ctx || muted) return;
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const level = ctx.createGain();
  source.buffer = buffer;
  filter.type = type;
  filter.frequency.value = cutoff;
  level.gain.value = gain;
  source.connect(filter).connect(level).connect(out ?? ctx.destination);
  source.start(ctx.currentTime + at);
}

// A voice made of pitches that don't agree, shaking as it falls.
function scream(voices: [from: number, to: number][], at: number, length: number, shake: number, gain = 0.1, type: OscillatorType = "sawtooth") {
  const steps = Math.round(length / 0.1);
  for (const [from, to] of voices) {
    for (let i = 0; i < steps; i++) {
      const pitch = from + ((to - from) * i) / steps;
      tone({ from: pitch * (1 + shake), to: pitch * (1 - shake), at: at + i * 0.1, length: 0.13, type, gain: gain * (1 - (i / steps) * 0.5) });
    }
  }
}

// One for each scene, timed to what's on screen.
const SCARES: Record<SceneId, () => void> = {
  // The music box, silence, then wings and a shriek.
  "lights-out": () => {
    for (const [at, pitch] of MUSIC_BOX) {
      tone({ from: pitch, at, length: 1.1, type: "sine", gain: 0.16 });
      tone({ from: pitch * 4.02, at, length: 0.35, type: "sine", gain: 0.035 });
      noise(0.02, 5000, 0.05, at, "highpass");
    }
    tone({ from: 46, to: 40, at: LIGHTS_OUT, length: 0.75, type: "sine", gain: 0.12 });
    wick(SCENES["lights-out"].hit - 0.08, 1);
  },
  "one-eye": () => {
    wick(SCENES["one-eye"].hit - 0.12, 1.4);
    for (let i = 0; i < 9; i++) noise(0.03, 3200, 0.16, 0.45 + i * 0.13 + (i % 3) * 0.03, "highpass"); // the bad bulb
  },
  // A sousaphone with something alive in it.
  "left-door": () => {
    const { hit } = SCENES["left-door"];
    noise(0.3, 260, 0.4, 0.04);
    scream([[92, 58], [139, 84], [185, 121], [246, 150]], hit - 0.08, 1.4, 0.05, 0.13);
    scream([[520, 300]], hit, 1.2, 0.16, 0.07, "square");
    noise(1.2, 900, 0.34, hit);
  },
  // Ratchets, then sheet metal.
  "right-door": () => {
    const { hit } = SCENES["right-door"];
    for (let i = 0; i < 8; i++) tone({ from: 1500 + i * 130, to: 700, at: i * 0.035, length: 0.03, gain: 0.07 });
    scream([[1480, 1120], [1571, 1010], [2210, 1630], [740, 410]], hit - 0.05, 1.3, 0.03, 0.075);
    noise(1.3, 2600, 0.22, hit, "bandpass");
    tone({ from: 88, to: 36, at: hit, length: 1.1, gain: 0.14 });
  },
  // Skate wheels getting nearer, a yelp, and the picture going.
  sprint: () => {
    const { hit, seconds } = SCENES.sprint;
    for (let i = 0; i < 10; i++) {
      noise(0.09, 500 + i * 130, 0.1 + i * 0.03, i * 0.11);
      tone({ from: 120 + i * 9, to: 60, at: i * 0.11, length: 0.06, type: "triangle", gain: 0.06 + i * 0.012 });
    }
    scream([[610, 940], [655, 870], [1230, 1690]], hit - 0.06, 0.65, 0.12, 0.1);
    for (let i = 0; i < 3; i++) noise(0.4, 7000, 0.26, seconds - 0.62 + i * 0.16);
  },
  // A chord with no beginning. It just stops.
  finale: () => {
    for (const from of [55, 58.3, 82.4, 311, 329.6]) for (let i = 0; i < 4; i++) tone({ from, at: i * 0.4, length: 0.9, type: from < 100 ? "sawtooth" : "sine", gain: 0.075 });
    noise(1.6, 420, 0.25);
  },
};
function wick(at: number, length: number) {
  scream([[1040, 690], [1108, 620], [1660, 980], [523, 330]], at, length, 0.2, 0.09);
  for (let i = 0; i < length * 24; i++) noise(0.03, 700, 0.3, at + i / 24);
  tone({ from: 70, to: 30, at, length, gain: 0.15 });
}

const tune = (notes: number[], step: number, type: OscillatorType = "square", gain = 0.06) =>
  notes.forEach((from, i) => tone({ from, at: i * step, length: step * 1.6, type, gain }));

export const sounds = {
  // A squeaky toy; higher as the combo grows.
  squeak(combo: number) {
    const base = 620 + Math.min(combo, 20) * 28;
    noise(0.06, 900, 0.25);
    tone({ from: base, to: base * 1.9, length: 0.07, type: "triangle", gain: 0.16 });
    tone({ from: base * 1.8, to: base * 0.9, at: 0.07, length: 0.11, type: "triangle", gain: 0.12 });
  },
  crack: () => {
    noise(0.1, 1600, 0.3);
    tone({ from: 190, to: 90, length: 0.12, type: "sawtooth", gain: 0.08 });
  },
  miss: () => noise(0.08, 320, 0.35),
  golden: () => tune([784, 988, 1175, 1568, 1976], 0.06, "triangle", 0.12),
  hello: () => tune([330, 262, 208], 0.13, "sawtooth", 0.07),
  tick: () => tone({ from: 880, length: 0.05, gain: 0.04 }),
  count: () => tone({ from: 440, length: 0.14, gain: 0.07 }),
  go: () => tone({ from: 880, length: 0.35, gain: 0.07 }),
  rush: () => tune([523, 659, 523, 659, 784], 0.08),
  perfect: (row: number) => tune([523 * 1.06 ** Math.min(row * 2, 24), 784 * 1.06 ** Math.min(row * 2, 24)], 0.07, "triangle", 0.13),
  thud: () => {
    noise(0.12, 420, 0.4);
    tone({ from: 130, to: 70, length: 0.12, type: "sine", gain: 0.2 });
  },
  whoosh: () => noise(0.14, 1400, 0.1),
  hop: () => tone({ from: 300, to: 620, length: 0.13, type: "triangle", gain: 0.12 }),
  crash: () => {
    noise(0.35, 2400, 0.35);
    tone({ from: 220, to: 50, length: 0.45, type: "sawtooth", gain: 0.1 });
  },
  right: () => tune([587, 880], 0.08, "triangle", 0.12),
  wrong: () => tone({ from: 160, to: 70, length: 0.4, type: "sawtooth", gain: 0.09 }),
  tool: () => noise(0.16, 2600, 0.12),
  // Plays a jumpscare's sound. Call what it returns to cut it short.
  scare(id: SceneId): () => void {
    if (!ctx || muted) return () => {};
    const bus = ctx.createGain();
    bus.connect(ctx.destination);
    out = bus;
    SCARES[id]();
    out = null;
    return () => bus.disconnect();
  },
  powerDown: () => tone({ from: 240, to: 30, length: 1.4, type: "sawtooth", gain: 0.1 }),
  win: () => tune([523, 659, 784, 1047, 784, 1047], 0.12, "triangle", 0.12),
};
