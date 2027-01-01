// Game sounds, made on the spot with Web Audio so there's nothing to download.
// Browsers only allow sound after a tap or click, so call unlock() from one.

let ctx: AudioContext | null = null;
let muted = false;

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
  osc.connect(level).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + length);
}

function noise(length: number, cutoff: number, gain: number) {
  if (!ctx || muted) return;
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const level = ctx.createGain();
  source.buffer = buffer;
  filter.type = "lowpass";
  filter.frequency.value = cutoff;
  level.gain.value = gain;
  source.connect(filter).connect(level).connect(ctx.destination);
  source.start();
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
  // Something in the dark, breathing in.
  dread: () => {
    tone({ from: 46, to: 62, length: 1, type: "sawtooth", gain: 0.16 });
    tone({ from: 49, to: 67, length: 1, type: "sawtooth", gain: 0.12 });
    [0.35, 0.45, 0.55, 0.65, 0.75].forEach((at, i) => tone({ from: 1400 - i * 90, to: 500, at, length: 0.04, gain: 0.03 }));
  },
  // A goat's scream through a broken speaker: voices that don't agree.
  jumpscare: () => {
    noise(1.3, 5200, 0.34);
    for (const [from, to] of [[880, 620], [932, 540], [1245, 700], [622, 410]]) {
      tone({ from: from * 0.55, to: from, length: 0.09, type: "sawtooth", gain: 0.1 });
      for (let i = 0; i < 11; i++) {
        const fall = i / 11;
        const pitch = from + (to - from) * fall;
        tone({ from: pitch * 1.13, to: pitch * 0.86, at: 0.09 + i * 0.105, length: 0.12, type: "sawtooth", gain: 0.1 * (1 - fall * 0.5) });
      }
    }
    tone({ from: 75, to: 32, length: 1.2, type: "square", gain: 0.16 });
  },
  powerDown: () => tone({ from: 240, to: 30, length: 1.4, type: "sawtooth", gain: 0.1 }),
  win: () => tune([523, 659, 784, 1047, 784, 1047], 0.12, "triangle", 0.12),
};
