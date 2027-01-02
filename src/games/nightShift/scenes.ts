// The six jumpscares: who is in each, how long it runs and when it hits. No
// drawing here, so the tests can read it.
export type Who = "wick" | "otis" | "thimble" | "tally" | "understudy";
export type SceneId = "lights-out" | "one-eye" | "left-door" | "right-door" | "sprint" | "finale";
// `hit` is when it reaches you, `swallow` when it comes the rest of the way.
type Scene = { who: Who; seconds: number; hit: number; swallow?: number };

// Lady Wick's music box: [seconds, pitch]. Her face lights up on each note, so
// notes stay under three a second: faster flashing can set off seizures. The
// spring is running down, so they get further apart.
export const MUSIC_BOX: [at: number, pitch: number][] = [
  [0.1, 698], [0.48, 1047], [0.86, 831], [1.24, 932], [1.66, 622], [2.1, 784], [2.6, 554], [3.2, 523],
];
export const LIGHTS_OUT = 3.55; // then only her eyes, getting nearer
export const EYES_SHUT = 4.75; // then nothing at all, until the hit

export const SCENES: Record<SceneId, Scene> = {
  "lights-out": { who: "wick", seconds: 6.75, hit: 5.1, swallow: 6.1 },
  "one-eye": { who: "wick", seconds: 2.95, hit: 1.15, swallow: 2.3 },
  "left-door": { who: "otis", seconds: 2.95, hit: 1.15, swallow: 2.3 },
  "right-door": { who: "thimble", seconds: 2.95, hit: 1.1, swallow: 2.25 },
  sprint: { who: "tally", seconds: 3.5, hit: 1.7 },
  finale: { who: "understudy", seconds: 3.2, hit: 0.5 },
};
export const ALL_SCENES = Object.keys(SCENES) as SceneId[];

// What gets you on each night. Running out of power is always "lights-out".
export const CAUGHT_BY: SceneId[] = ["left-door", "right-door", "sprint", "one-eye", "finale"];
