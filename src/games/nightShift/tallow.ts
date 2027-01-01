// Old Tallow: a ram cast in candle wax over an iron frame, burnt and never
// repaired.
import * as THREE from "three";
import { Pile, ball, block, cone, ring, tube, type Vec } from "../three/pile";
import { IRON, RUST, SOOT, drip, sculpt, strut, wobble, type Animatronic, type Kit } from "./scare";

const WAX = "#8f8068";
const OLD_WAX = "#5f5140";
const TOOTH = "#a8976a";
const FLAME = "#58ffc8";

const { smoothstep, lerp, clamp } = THREE.MathUtils;

// The head without its jaw, from one ball: brow, sunken eyes, long muzzle.
function skull() {
  return sculpt(new THREE.SphereGeometry(1, 72, 56), (p) => {
    const { x, y, z } = p;
    const front = smoothstep(z, 0.05, 1);
    let depth = 1;
    for (const side of [1, -1]) {
      const away = Math.hypot(x - side * 0.68, (y - 0.52) * 1.15, z - 0.5);
      depth -= 0.34 * (1 - smoothstep(away, 0.06, 0.34)); // eye sockets
      depth += 0.1 * (1 - smoothstep(Math.hypot(x - side * 0.5, (y - 0.82) * 1.6, z - 0.42), 0, 0.34)); // brows
      depth -= 0.16 * (1 - smoothstep(Math.hypot(x - side * 0.85, y + 0.28, z - 0.42), 0, 0.42)); // hollow cheeks
    }
    const lump = 1 + wobble(x, y, z) * 0.022;
    p.set(x * 0.7 * (1 - 0.46 * front), y * 0.78 * (1 - 0.5 * front) - 0.12 * front, z * 0.72 + front ** 1.4 * 0.68);
    p.multiplyScalar(depth * lump);
    if (p.y < -0.3) p.y = -0.3 + (p.y + 0.3) * 0.15; // flat, where the mouth is
  });
}
function jawbone() {
  return sculpt(new THREE.SphereGeometry(1, 48, 28), (p) => {
    const front = smoothstep(p.z, -0.2, 1);
    const lump = 1 + wobble(p.x, p.y, p.z) * 0.04;
    p.set(p.x * 0.52 * (1 - 0.38 * front), (p.y > 0 ? p.y * 0.05 : p.y * 0.26) * lump, 0.52 + p.z * 0.8);
  });
}

export function buildTallow({ scene, skin, metal, bright, rng, mesh }: Kit): Animatronic {
  const body = new THREE.Group();
  const head = new THREE.Group();
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.3, -0.12);
  head.add(jaw);

  // ---- the head ----
  const flesh = new Pile().add(skull(), WAX);
  const iron = new Pile();
  for (const side of [1, -1]) {
    // Ears, torn and hanging.
    flesh.add(sculpt(ball(18, 14), (p) => (p.y += p.x * p.x * -0.35)), OLD_WAX, { at: [side * 0.86, 0.12, -0.12], turn: [0.3, side * -0.3, side * -0.5], size: [0.36, 0.12, 0.17] });
    // Horns: iron rings on a curl that opens outwards.
    const horn = (t: number) => {
      const a = 0.85 - t * 5.4;
      const r = 0.62 - t * 0.24;
      return new THREE.Vector3(side * (0.34 + t * 0.95 + Math.sin(t * 3) * 0.12), 0.12 + Math.cos(a) * r * 1.15, -0.42 + Math.sin(a) * r);
    };
    for (let i = 0; i < 48; i++) {
      const t = i / 48;
      const r = 0.23 * (1 - t) ** 0.75 + 0.02;
      strut(iron, horn(t), horn((i + 1.3) / 48), r * (i % 2 ? 1.05 : 0.95), i % 5 === 2 ? RUST : "#37322f", r * (i % 2 ? 0.93 : 0.9));
    }
    // The hinge, its bolt and a piston.
    iron
      .add(tube(1, 16), IRON, { at: [side * 0.5, -0.28, -0.1], turn: [0, 0, Math.PI / 2], size: [0.15, 0.16, 0.15] })
      .add(tube(1, 6), RUST, { at: [side * 0.6, -0.28, -0.1], turn: [0, 0, Math.PI / 2], size: [0.07, 0.07, 0.07] });
    flesh.add(ball(12, 8), SOOT, { at: [side * 0.12, -0.08, 1.3], turn: [0, 0, side * 0.5], size: [0.05, 0.085, 0.06] }); // nostrils
  }
  // Plates screwed over the worst of it.
  iron.add(sculpt(new THREE.BoxGeometry(0.34, 0.03, 0.5, 6, 1, 6), (p) => (p.y -= p.x * p.x * 1.4)), RUST, { at: [0.03, 0.42, 0.7], turn: [0.75, 0, 0.2], size: [0.8, 1, 0.75] });
  for (const [x, z] of [[-0.06, 0.58], [0.13, 0.6], [-0.05, 0.8], [0.11, 0.82]]) iron.add(ball(8, 6), IRON, { at: [x, 0.56 - (z - 0.58) * 0.95, z], size: 0.026 });
  // Candles stuck to the brow, and what ran off them.
  const wicks: THREE.Vector3[] = [];
  for (const [x, y, z, h, r] of [[0, 0.72, 0.16, 0.44, 0.1], [0.24, 0.68, 0.06, 0.26, 0.085], [-0.22, 0.7, 0.08, 0.34, 0.09], [0.1, 0.74, -0.2, 0.55, 0.09], [-0.36, 0.6, -0.08, 0.2, 0.075]]) {
    flesh.add(tube(0.85, 14), "#cfc2a4", { at: [x, y + h / 2, z], turn: [0, 0, -x * 0.35], size: [r, h, r] });
    flesh.add(ball(14, 8), WAX, { at: [x, y, z], size: [r * 1.9, 0.07, r * 1.9] });
    for (let i = 0; i < 4; i++) {
      const a = rng() * 6.3;
      drip(flesh, [x + Math.cos(a) * r * 0.95, y + h * (0.95 - rng() * 0.3), z + Math.sin(a) * r * 0.95], h * (0.3 + rng() * 0.5), 0.022, "#cfc2a4");
    }
    wicks.push(new THREE.Vector3(x + x * 0.35 * h, y + h, z));
  }
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? 1 : -1;
    const z = -0.1 + rng() * 1.2;
    const wide = lerp(0.66, 0.33, smoothstep(z, 0.1, 1.15));
    drip(flesh, [side * wide * (0.9 + rng() * 0.1), 0.02 - rng() * 0.2, z], 0.1 + rng() * 0.34, 0.02 + rng() * 0.026, rng() < 0.3 ? OLD_WAX : WAX);
  }
  mesh(flesh, skin, head, 1);

  // Eyes set deep, with a goat's sideways pupil.
  const glare = new Pile();
  const dark = new Pile();
  for (const side of [1, -1]) {
    const at: Vec = [side * 0.32, 0.22, 0.56];
    dark.add(ball(20, 14), SOOT, { at: [at[0], at[1], at[2] - 0.09], size: [0.19, 0.17, 0.15] });
    glare.add(ball(20, 14), side > 0 ? "#ffb23e" : "#e8912a", { at, size: side > 0 ? 0.105 : 0.085 });
    dark.add(block(), "#050303", { at: [at[0] + side * 0.005, at[1], at[2] + 0.1], turn: [0, side * 0.1, side * 0.16], size: [0.12, 0.03, 0.05] });
    iron.add(ring(0.12), RUST, { at: [at[0], at[1], at[2] + 0.02], turn: [0, side * 0.35, 0], size: [0.16, 0.14, 0.1] });
  }
  mesh(glare, bright, head);
  mesh(dark, metal, head);

  // ---- the mouth ----
  const teeth = new Pile();
  const lower = new Pile();
  const gum = "#3a100e";
  const fang = (pile: Pile, x: number, z: number, long: number, up: 1 | -1, lean: number) =>
    pile.add(cone(7), rng() < 0.25 ? "#8c7440" : TOOTH, { at: [x, (up * long) / 2, z], turn: [up < 0 ? Math.PI : 0, rng() * 3, lean], size: [0.034 + rng() * 0.02, long, 0.045] });
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i <= 22; i++) {
      if (rng() < 0.08) continue; // some are missing
      const a = (i / 22 - 0.5) * 2.9;
      const [w, d] = [0.3 - row * 0.09, 1.02 - row * 0.26];
      const [x, z] = [Math.sin(a) * w, 0.2 + Math.cos(a) * d];
      const long = (0.15 + rng() * 0.17) * (row ? 0.8 : 1) * (i === 8 || i === 14 ? 1.7 : 1);
      fang(teeth, x, z, long, -1, (rng() - 0.5) * 0.3);
      fang(lower, x * 1.02, z + 0.1, long * 0.95, 1, (rng() - 0.5) * 0.35);
    }
  }
  const upperTeeth = mesh(teeth, skin, head, 0.35);
  upperTeeth.position.y = -0.3;
  const roof = new Pile().add(ball(20, 10), "#1c0605", { at: [0, -0.32, 0.5], size: [0.31, 0.03, 0.76] });
  for (let i = 0; i < 9; i++) roof.add(ring(0.16, Math.PI), i % 2 ? gum : "#220807", { at: [0, -0.36, 0.15 + i * 0.13], size: [0.27 - i * 0.012, 0.09, 0.3] });
  mesh(roof, metal, head);
  // A throat of ribbed hose, with something lit at the bottom.
  const throat = new Pile();
  for (let i = 0; i < 9; i++) throat.add(ring(0.17), i % 2 ? "#2d0c0a" : IRON, { at: [0, -0.46 - i * 0.03, -0.05 - i * 0.14], size: [0.36 - i * 0.02, 0.38 - i * 0.02, 0.4] });
  mesh(throat, metal, head);
  mesh(new Pile().add(ball(14, 10), FLAME, { at: [0, -0.72, -1.35], size: 0.17 }), bright, head);

  const chin = new Pile().add(jawbone(), WAX).add(ball(20, 10), "#1f0706", { at: [0, 0.035, 0.5], size: [0.41, 0.03, 0.72] });
  for (let i = 0; i < 18; i++) {
    const z = 0.1 + rng() * 1.08;
    drip(chin, [(rng() - 0.5) * 0.5 * (1.3 - z * 0.4), -0.14, z], 0.15 + rng() * (z > 0.9 ? 0.6 : 0.3), 0.024 + rng() * 0.024, rng() < 0.4 ? OLD_WAX : WAX);
  }
  mesh(chin, skin, jaw, 1);
  mesh(lower, skin, jaw, 0.35).position.y = 0.02;
  // A wire tongue.
  const tongue = new Pile();
  for (let i = 0; i < 12; i++) tongue.add(ball(12, 8), i % 2 ? "#4a1512" : "#6e1f19", { at: [Math.sin(i) * 0.02, 0.07 + Math.sin(i * 0.28) * 0.1, 0.1 + i * 0.1], size: [0.16 - i * 0.007, 0.055, 0.075] });
  const lick = mesh(tongue, metal, jaw);

  // ---- neck and shoulders ----
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    strut(iron, new THREE.Vector3(Math.cos(a) * 0.32, -0.25 + Math.sin(a) * 0.3, -0.45), new THREE.Vector3(Math.cos(a + 0.5) * 0.5, -1.7, -1.1 + Math.sin(a) * 0.3), 0.045 + (i % 3) * 0.015, [SOOT, RUST, IRON][i % 3]);
  }
  mesh(iron, metal, head, 0.7);
  const chest = new Pile();
  for (let i = 0; i < 5; i++) chest.add(ring(0.07, Math.PI * 1.1), i % 2 ? RUST : IRON, { at: [0, -1.9 - i * 0.28, -1], turn: [Math.PI / 2.3, 0, -0.15], size: [1 + i * 0.05, 0.75, 1] });
  chest.add(sculpt(ball(30, 20), (p) => p.multiplyScalar(1 + wobble(p.x, p.y, p.z) * 0.07)), OLD_WAX, { at: [0, -2.35, -1.3], size: [1.35, 0.9, 0.7] });
  mesh(chest, skin, body, 1);

  // Hands of wire and nails.
  const hands = [1, -1].map((side) => {
    const pile = new Pile();
    const palm = new THREE.Vector3();
    strut(pile, new THREE.Vector3(side * 0.25, -1.9, -0.9), palm, 0.1, RUST, 0.07);
    strut(pile, new THREE.Vector3(side * 0.38, -1.9, -0.85), palm.clone().setX(side * 0.07), 0.035, IRON);
    pile.add(ball(14, 10), IRON, { size: [0.19, 0.17, 0.09] });
    for (let i = 0; i < 5; i++) {
      const a = (i - 2) * 0.36 + side * 0.12;
      let from = new THREE.Vector3(Math.sin(a) * 0.15, Math.cos(a) * 0.12, 0.02);
      for (let j = 0; j < 3; j++) {
        const long = [0.3, 0.25, 0.26][j] * (i === 0 || i === 4 ? 0.8 : 1);
        const bend = 0.25 + j * 0.55;
        const to = from.clone().add(new THREE.Vector3(Math.sin(a) * long * Math.cos(bend), Math.cos(a) * long * Math.cos(bend), Math.sin(bend) * long));
        strut(pile, from, to, 0.04 - j * 0.006, j === 2 ? "#a79f92" : IRON, j === 2 ? 0.002 : 0.03);
        pile.add(ball(10, 8), RUST, { at: [from.x, from.y, from.z], size: 0.048 - j * 0.006 });
        from = to;
      }
    }
    const hand = new THREE.Group();
    mesh(pile, metal, hand, 0.4);
    scene.add(hand);
    return hand;
  });

  const flames = wicks.map((at) => {
    const flame = mesh(new Pile().add(ball(10, 10), FLAME, { at: [0, 0.07, 0], size: [0.032, 0.085, 0.032] }).add(ball(8, 8), "#eafff6", { at: [0, 0.045, 0.012], size: [0.016, 0.035, 0.024] }), bright, head);
    flame.position.copy(at);
    return flame;
  });

  return {
    body,
    head,
    glow: { color: FLAME, at: [-0.1, 1.35, 1.15] },
    pose({ time, here, come, rage, bite, swallow, aspect, calm }) {
      head.rotation.set(lerp(-0.3, 0.2, come) + Math.sin(time * 61) * 0.07 * rage - swallow * 0.1, Math.sin(time * 47) * 0.13 * rage, lerp(0.5, 0.08, come) + Math.sin(time * 53 + 1) * 0.11 * rage);
      head.position.set(Math.sin(time * 71) * 0.06 * rage, Math.sin(time * 59) * 0.05 * rage + swallow * 0.55, 0);
      // The jaw drops far too low, then bites.
      jaw.rotation.x = 0.3 + come * 0.61 - bite * 0.55 + swallow * 0.35;
      lick.rotation.x = calm ? 0 : Math.sin(time * 38) * 0.1;
      hands.forEach((hand, i) => {
        const side = i ? -1 : 1;
        const grab = clamp((here + 0.08 - i * 0.05) / 0.12, 0, 1) ** 2;
        const wide = Math.min(1.35, 0.95 * aspect + 0.12);
        hand.position.set(side * lerp(1.9, wide, grab), lerp(-2.6, (aspect < 1 ? -1.25 : -0.72) + i * 0.16, grab) + Math.sin(time * 40 + i * 2) * 0.03 * rage, lerp(-2, 1.05, grab));
        hand.rotation.set(0.15 - grab * 0.35, side * -0.25, side * (0.5 - grab * 0.35));
      });
      flames.forEach((flame, i) => {
        flame.scale.y = calm ? 1 : 1 + Math.sin(time * 27 + i * 2) * 0.2;
        flame.rotation.x = -0.9 * (1 - clamp(here * 4, 0, 1));
      });
    },
  };
}
