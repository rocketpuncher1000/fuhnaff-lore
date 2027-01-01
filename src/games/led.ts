// The 14-segment digits and letters of a digital scoreboard, as path data that
// works both in an <svg> and in a canvas (new Path2D).

export const LED_WIDTH = 13; // one character, with the gap after it
export const LED_HEIGHT = 18;

// A bar with pointed ends from (x1, y1) to (x2, y2).
function bar(x1: number, y1: number, x2: number, y2: number, half = 0.95): string {
  const length = Math.hypot(x2 - x1, y2 - y1);
  const ux = (x2 - x1) / length;
  const uy = (y2 - y1) / length;
  const at = (along: number, side: number) =>
    `${(x1 + ux * along - uy * side).toFixed(2)} ${(y1 + uy * along + ux * side).toFixed(2)}`;
  return `M${at(0, 0)}L${at(half, half)}L${at(length - half, half)}L${at(length, 0)}L${at(length - half, -half)}L${at(half, -half)}Z`;
}

const [L, M, R] = [1, 5.5, 10];
const [T, C, B] = [1, 9, 17];
const g = 0.15; // the gap between neighbouring bars
const d = 1.5; // how far the diagonals stay from the corners

// Bit order of common 14-segment displays.
const SEGMENTS = [
  bar(L + g, T, R - g, T),
  bar(R, T + g, R, C - g),
  bar(R, C + g, R, B - g),
  bar(L + g, B, R - g, B),
  bar(L, C + g, L, B - g),
  bar(L, T + g, L, C - g),
  bar(L + g, C, M - g, C),
  bar(M + g, C, R - g, C),
  bar(L + d, T + d, M - 0.8, C - 1.2, 0.75),
  bar(M, T + 1.1, M, C - g),
  bar(R - d, T + d, M + 0.8, C - 1.2, 0.75),
  bar(M - 0.8, C + 1.2, L + d, B - d, 0.75),
  bar(M, C + g, M, B - 1.1),
  bar(M + 0.8, C + 1.2, R - d, B - d, 0.75),
];

const DOT = (y: number) => `M${M - 1} ${y - 1}h2v2h-2Z`;

// prettier-ignore
const GLYPHS: Record<string, number> = {
  "0": 0x003f, "1": 0x0006, "2": 0x00db, "3": 0x00cf, "4": 0x00e6, "5": 0x00ed, "6": 0x00fd, "7": 0x0007, "8": 0x00ff, "9": 0x00ef,
  A: 0x00f7, B: 0x128f, C: 0x0039, D: 0x120f, E: 0x00f9, F: 0x0071, G: 0x00bd, H: 0x00f6, I: 0x1209, J: 0x001e, K: 0x2470, L: 0x0038,
  M: 0x0536, N: 0x2136, O: 0x003f, P: 0x00f3, Q: 0x203f, R: 0x20f3, S: 0x00ed, T: 0x1201, U: 0x003e, V: 0x0c30, W: 0x2836, X: 0x2d00,
  Y: 0x1500, Z: 0x0c09, "-": 0x00c0, "+": 0x12c0, "/": 0x0c00,
};

const pick = (bits: number) => SEGMENTS.filter((_, i) => bits & (1 << i)).join("");

// Every bar of a character, for the unlit ones that show faintly.
export const LED_GHOST = pick(0x3fff);

const cache = new Map<string, string>();
export function ledPath(char: string): string {
  const key = char.toUpperCase();
  let path = cache.get(key);
  if (path === undefined) {
    path = key === ":" ? DOT(5.5) + DOT(12.5) : pick(GLYPHS[key] ?? 0);
    cache.set(key, path);
  }
  return path;
}

// Draws on a canvas with the top left corner at (x, y). Returns the width.
export function drawLed(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, height: number, color: string) {
  const scale = height / LED_HEIGHT;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  for (const char of text) {
    if (char !== ":") {
      ctx.globalAlpha = 0.09;
      ctx.fill(new Path2D(LED_GHOST));
    }
    ctx.globalAlpha = 1;
    ctx.shadowColor = color;
    ctx.shadowBlur = height * 0.22;
    ctx.fill(new Path2D(ledPath(char)));
    ctx.shadowBlur = 0;
    ctx.translate(LED_WIDTH, 0);
  }
  ctx.restore();
  return text.length * LED_WIDTH * scale;
}
