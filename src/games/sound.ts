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

// ---- jumpscares ----

type Room = { dry: GainNode; stop: () => void };
let echo: AudioBuffer | null = null;

// A concrete room: everything a scene plays is overdriven, rings off the walls
// and is squeezed, so the quiet parts are close and the loud parts are louder.
function room(ctx: AudioContext): Room {
  if (echo?.sampleRate !== ctx.sampleRate) {
    echo = ctx.createBuffer(2, Math.ceil(ctx.sampleRate * 1.3), ctx.sampleRate);
    for (let side = 0; side < 2; side++) {
      const data = echo.getChannelData(side);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3.5;
    }
  }
  const dry = ctx.createGain();
  const drive = ctx.createWaveShaper();
  drive.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 2.4) / Math.tanh(2.4));
  const walls = ctx.createConvolver();
  walls.buffer = echo;
  const wet = ctx.createGain();
  wet.gain.value = 0.32;
  const squeeze = ctx.createDynamicsCompressor();
  squeeze.threshold.value = -20;
  squeeze.ratio.value = 6;
  squeeze.attack.value = 0.002;
  const end = ctx.createGain();
  end.gain.value = 0.8;
  dry.connect(drive).connect(squeeze);
  drive.connect(walls).connect(wet).connect(squeeze);
  squeeze.connect(end).connect(ctx.destination);
  return { dry, stop: () => end.disconnect() };
}

// A throat: rough voices through two moving resonances, torn up by fast noise.
// `mouth` is where the resonances start and end.
type Throat = { at: number; length: number; voices: number[]; fall?: number; mouth: [from: number, to: number][]; rough?: number; gain?: number };
function shriek({ at, length, voices, fall = 0.7, mouth, rough = 0.12, gain = 0.3 }: Throat) {
  if (!ctx || !out) return;
  const start = ctx.currentTime + at;
  const end = start + length;
  const level = ctx.createGain();
  level.gain.setValueAtTime(0.0001, start);
  level.gain.exponentialRampToValueAtTime(gain, start + 0.025);
  level.gain.setValueAtTime(gain, end - 0.12);
  level.gain.exponentialRampToValueAtTime(0.0001, end);
  level.connect(out);
  const mixed = ctx.createGain();
  for (const [from, to] of mouth) {
    const shape = ctx.createBiquadFilter();
    shape.type = "bandpass";
    shape.Q.value = 2.2;
    shape.frequency.setValueAtTime(from, start);
    shape.frequency.exponentialRampToValueAtTime(to, end);
    mixed.connect(shape).connect(level);
  }
  // Slow noise, used to shake the pitch.
  const shakes = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
  const data = shakes.getChannelData(0);
  const hold = Math.round(ctx.sampleRate / 70);
  for (let i = 0, value = 0; i < data.length; i++) data[i] = i % hold ? value : (value = Math.random() * 2 - 1);
  const shaker = ctx.createBufferSource();
  shaker.buffer = shakes;
  shaker.start(start);
  for (const pitch of voices) {
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(pitch * 0.6, start);
    osc.frequency.exponentialRampToValueAtTime(pitch, start + 0.06);
    osc.frequency.exponentialRampToValueAtTime(pitch * fall, end);
    const depth = ctx.createGain();
    depth.gain.value = pitch * rough;
    shaker.connect(depth).connect(osc.frequency);
    osc.connect(mixed);
    osc.start(start);
    osc.stop(end);
  }
}

// Air, in or out.
function breath(at: number, length: number, pitch: number, gain: number) {
  if (!ctx || !out) return;
  const start = ctx.currentTime + at;
  const source = ctx.createBufferSource();
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.sin((i / data.length) * Math.PI) ** 2 * (0.7 + 0.3 * Math.sin(i * 0.011));
  const shape = ctx.createBiquadFilter();
  shape.type = "bandpass";
  shape.Q.value = 3;
  shape.frequency.setValueAtTime(pitch, start);
  shape.frequency.linearRampToValueAtTime(pitch * 0.6, start + length);
  const level = ctx.createGain();
  level.gain.value = gain;
  source.buffer = buffer;
  source.connect(shape).connect(level).connect(out);
  source.start(start);
}

// Something heavy arriving.
function slam(at: number) {
  tone({ from: 95, to: 26, at, length: 0.7, type: "sine", gain: 0.6 });
  noise(0.22, 1800, 0.5, at);
  noise(0.5, 260, 0.5, at);
}
// The building, before anything happens: two notes that don't agree.
const dread = (length: number, at = 0) => [41, 43.6, 61.5].forEach((from) => tone({ from, to: from * 0.97, at, length: length * 1.6, type: "sine", gain: 0.11 }));
const creak = (at: number, pitch: number) => {
  for (let i = 0; i < 9; i++) tone({ from: pitch * (1 + i * 0.05), to: pitch * 0.8, at: at + i * (0.05 - i * 0.002), length: 0.035, type: "sawtooth", gain: 0.05 });
};

// One for each scene, timed to what's on screen.
const SCARES: Record<SceneId, () => void> = {
  // The music box running down, her breathing, nothing, then all of her.
  "lights-out": () => {
    const { hit, swallow = hit } = SCENES["lights-out"];
    MUSIC_BOX.forEach(([at, pitch], i) => {
      const flat = 1 - i * 0.006; // the spring is going
      tone({ from: pitch * flat, to: pitch * flat * 0.985, at, length: 1.3, type: "sine", gain: 0.15 });
      tone({ from: pitch * flat * 4.02, at, length: 0.35, type: "sine", gain: 0.03 });
      noise(0.02, 5000, 0.04, at, "highpass");
    });
    dread(1.2, LIGHTS_OUT - 0.1);
    breath(LIGHTS_OUT + 0.25, 0.55, 900, 0.5);
    breath(LIGHTS_OUT + 0.8, 0.38, 620, 0.9);
    wick(hit, swallow + 0.2 - hit);
  },
  "one-eye": () => {
    const { hit, swallow = hit } = SCENES["one-eye"];
    dread(hit - 0.2);
    creak(0.5, 420);
    breath(0.6, 0.36, 800, 0.7);
    wick(hit, swallow + 0.2 - hit);
    for (let i = 0; i < 9; i++) noise(0.03, 3200, 0.3, hit + 0.15 + i * 0.12 + (i % 3) * 0.03, "highpass"); // the bad bulb
  },
  // A sousaphone with something alive in it.
  "left-door": () => {
    const { hit, swallow = hit } = SCENES["left-door"];
    dread(hit - 0.2);
    tone({ from: 62, to: 55, at: 0.15, length: 0.5, type: "sawtooth", gain: 0.1 });
    breath(0.5, 0.45, 240, 1);
    slam(hit);
    shriek({ at: hit, length: swallow + 0.2 - hit, voices: [73, 110, 116.5, 155], fall: 0.6, mouth: [[260, 620], [900, 1500]], rough: 0.1, gain: 0.6 });
    shriek({ at: hit + 0.04, length: swallow + 0.1 - hit, voices: [392, 415], fall: 0.8, mouth: [[1300, 2300]], rough: 0.3, gain: 0.3 });
  },
  // Ratchets, then sheet metal, then the line goes.
  "right-door": () => {
    const { hit, swallow = hit, seconds } = SCENES["right-door"];
    dread(hit - 0.2);
    creak(0.3, 260);
    for (let i = 0; i < 10; i++) tone({ from: 1500 + i * 130, to: 700, at: 0.62 + i * 0.03, length: 0.03, gain: 0.07 });
    slam(hit);
    shriek({ at: hit, length: swallow + 0.16 - hit, voices: [740, 784, 1109, 370], fall: 1.25, mouth: [[1500, 2900], [3100, 4200]], rough: 0.08, gain: 0.5 });
    noise(swallow + 0.16 - hit, 2600, 0.3, hit, "bandpass");
    noise(seconds - swallow - 0.34, 7000, 0.3, swallow + 0.16);
  },
  // Nothing, then skate wheels getting nearer, and a laugh that isn't one.
  sprint: () => {
    const { hit, seconds } = SCENES.sprint;
    dread(hit - 0.3);
    for (let i = 0; i < 11; i++) {
      const at = 0.6 + i * ((hit - 0.75) / 11);
      noise(0.08, 400 + i * 150, 0.1 + i * 0.05, at);
      tone({ from: 110 + i * 9, to: 50, at, length: 0.06, type: "triangle", gain: 0.06 + i * 0.03 });
    }
    slam(hit - 0.05);
    for (let i = 0; i < 6; i++) shriek({ at: hit + i * 0.18, length: 0.16, voices: [310 + i * 46, 329 + i * 46], fall: 1.3, mouth: [[900 + i * 180, 1700 + i * 180], [2500, 2900]], rough: 0.14, gain: 0.55 });
    noise(0.5, 7000, 0.3, seconds - 0.7);
  },
  // It doesn't make a sound. Everything else does.
  finale: () => {
    const { hit } = SCENES.finale;
    slam(hit);
    for (const from of [55, 58.3, 82.4, 1244, 1318]) tone({ from, to: from * 0.985, at: hit, length: 3.4, type: from < 100 ? "sawtooth" : "sine", gain: from < 100 ? 0.16 : 0.07 });
    breath(hit + 1.45, 0.75, 500, 1);
  },
};
function wick(at: number, length: number) {
  slam(at);
  shriek({ at, length, voices: [466, 494, 698, 233], fall: 1.18, mouth: [[1100, 1900], [2600, 3600]], rough: 0.2, gain: 0.55 });
  for (let i = 0; i < length * 22; i++) noise(0.03, 700, 0.4, at + i / 22); // wings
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
    const { dry, stop } = room(ctx);
    out = dry;
    SCARES[id]();
    out = null;
    return stop;
  },
  powerDown: () => tone({ from: 240, to: 30, length: 1.4, type: "sawtooth", gain: 0.1 }),
  win: () => tune([523, 659, 784, 1047, 784, 1047], 0.12, "triangle", 0.12),
};
