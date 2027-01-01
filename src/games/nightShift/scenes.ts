// The six jumpscares: who is in each, how long it runs and when it hits. No
// drawing here, so the tests can read it.
export type Who = "wick" | "otis" | "thimble" | "tally" | "understudy";
export type SceneId = "lights-out" | "one-eye" | "left-door" | "right-door" | "sprint" | "finale";
type Scene = { who: Who; seconds: number; hit: number }; // `hit` is when it reaches you

// Lady Wick's music box: [seconds, pitch]. Her face lights up on each note, so
// notes stay under three a second: faster flashing can set off seizures. The
// spring is running down, so they get further apart.
export const MUSIC_BOX: [at: number, pitch: number][] = [
  [0.1, 698], [0.48, 1047], [0.86, 831], [1.24, 932], [1.66, 622], [2.1, 784], [2.6, 554], [3.2, 523],
];
export const LIGHTS_OUT = 3.55; // then nothing at all, until the hit

export const SCENES: Record<SceneId, Scene> = {
  "lights-out": { who: "wick", seconds: 5.5, hit: 4.35 },
  "one-eye": { who: "wick", seconds: 1.9, hit: 0.3 },
  "left-door": { who: "otis", seconds: 1.95, hit: 0.34 },
  "right-door": { who: "thimble", seconds: 1.95, hit: 0.3 },
  sprint: { who: "tally", seconds: 2.5, hit: 1.2 },
  finale: { who: "understudy", seconds: 1.7, hit: 0 },
};
export const ALL_SCENES = Object.keys(SCENES) as SceneId[];

// What gets you on each night. Running out of power is always "lights-out".
export const CAUGHT_BY: SceneId[] = ["left-door", "right-door", "sprint", "one-eye", "finale"];
