// Merrily: a carousel mare left out in the rain for thirty years. The paint is
// peeling, a cheek is gone, and her lower jaw is bare metal on one good hinge.
import * as THREE from "three";
import { Pile, ball, ring, tube, type Vec } from "../three/pile";
import { IRON, RUST, SOOT, drip, sculpt, strut, wobble, type Animatronic, type Kit } from "./scare";

const PAINT = new THREE.Color("#8d9ea3");
const PRIMER = new THREE.Color("#a58a6c");
const WOOD = new THREE.Color("#3a2418");
const ROT = new THREE.Color("#1a0605");
const BRASS = "#8a6426";
const TOOTH = "#a79a72";
const OIL = "#1d0504";

const { smoothstep, lerp, clamp } = THREE.MathUtils;
const at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// The cheek that's missing, as a spot on the ball the head is made from.
const holeAt = (x: number, y: number, z: number) => 1 - smoothstep(Math.hypot((x - 0.72) * 0.9, y + 0.14, (z - 0.62) * 0.85) + wobble(x * 2, y * 2, z) * 0.05, 0.16, 0.36);

function skull() {
  const torn: number[] = [];
  const shape = sculpt(new THREE.SphereGeometry(1, 112, 84), (p) => {
    const { x, y, z } = p;
    const front = smoothstep(z, 0, 1);
    const hole = holeAt(x, y, z);
    torn.push(hole);
    let depth = 1 + wobble(x, y, z) * 0.012 - hole * 0.34;
    for (const side of [1, -1]) {
      depth -= 0.36 * (1 - smoothstep(Math.hypot(x - side * 0.74, (y - 0.46) * 1.1, z - 0.44), 0.06, 0.3)); // sockets
      depth += 0.09 * (1 - smoothstep(Math.hypot(x - side * 0.6, (y - 0.78) * 1.5, z - 0.36), 0, 0.32)); // brow bones
      depth -= 0.13 * (1 - smoothstep(Math.hypot(x - side * 0.5, (y - 0.35) * 1.4, z - 0.82), 0, 0.3)); // sunk beside the nose
    }
    // Long and narrow, flaring again at the nostrils.
    const slim = 1 - 0.56 * front + 0.2 * smoothstep(z, 0.86, 1);
    p.set(x * 0.62 * slim, y * 0.8 * (1 - 0.48 * front) - 0.14 * front, z * 0.66 + front ** 1.3 * 0.9).multiplyScalar(depth);
    if (p.y < -0.3) p.y = -0.3 + (p.y + 0.3) * 0.12;
  });
  return { shape, torn };
}

// Paint over primer over wood, and rot where the cheek was.
function peel(shape: THREE.BufferGeometry, amount = 1) {
  const { position } = shape.attributes;
  const colors = new Float32Array(position.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const worn = wobble(x * 1.1 + 2, y * 0.9, z * 0.8) * 0.6 + wobble(x * 3.1, y * 2.7 + 1, z * 2.3) * 0.35;
    c.copy(PAINT).lerp(PRIMER, smoothstep(worn * amount, 0.12, 0.2)).lerp(WOOD, smoothstep(worn * amount, 0.3, 0.4));
    c.multiplyScalar(1 - 0.35 * Math.abs(wobble(x * 2, y * 0.6, z * 2)));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  shape.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return shape;
}

// A hanging wire or rope through some points.
function cord(pile: Pile, points: THREE.Vector3[], r: number, color: string, steps = 14) {
  pile.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), steps, r, 6), color);
}

export function buildMerrily({ scene, skin, metal, bright, rng, mesh }: Kit): Animatronic {
  const body = new THREE.Group();
  const head = new THREE.Group();
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.32, -0.05);
  head.add(jaw);

  // ---- the head ----
  const { shape, torn } = skull();
  peel(shape);
  const hide = shape.attributes.color;
  const c = new THREE.Color();
  torn.forEach((hole, i) => {
    c.fromBufferAttribute(hide, i).lerp(ROT, smoothstep(hole, 0.08, 0.45));
    hide.setXYZ(i, c.r, c.g, c.b);
  });
  const face = new THREE.Mesh(shape, skin);
  face.frustumCulled = false;
  head.add(face);
  const iron = new Pile();
  const bits = new Pile();
  for (const side of [1, -1]) {
    // Ears: one pricked, one snapped off short.
    const ear = peel(sculpt(new THREE.ConeGeometry(0.15, side > 0 ? 0.24 : 0.56, 20, 8, true), (p) => (p.z = p.z * 0.5 - p.x * p.x * 3)));
    const flap = new THREE.Mesh(ear, skin);
    flap.position.set(side * 0.33, side > 0 ? 0.78 : 0.92, -0.12);
    flap.rotation.set(-0.1, side * 0.4, side * -0.3);
    flap.frustumCulled = false;
    head.add(flap);
    bits.add(ball(14, 10), SOOT, { at: [side * 0.15, -0.14, 1.47], turn: [0, 0, side * 0.6], size: [0.055, 0.095, 0.07] });
    for (let i = 0; i < 3; i++) drip(bits, [side * (0.13 + i * 0.02), -0.2, 1.45 - i * 0.04], 0.12 + rng() * 0.3, 0.014, OIL);
    // The bridle, with a dead bulb in each rosette.
    iron
      .add(ring(0.25), BRASS, { at: [side * 0.56, 0.06, 0.1], turn: [0, side * (Math.PI / 2 - 0.35), 0], size: 0.13 })
      .add(ball(12, 8), "#3b3326", { at: [side * 0.59, 0.06, 0.11], size: 0.085 });
  }
  cord(iron, [at(-0.56, 0.06, 0.1), at(-0.36, -0.02, 0.75), at(-0.2, 0.17, 1.12), at(0, 0.235, 1.16), at(0.2, 0.17, 1.12), at(0.37, 0, 0.72)], 0.028, "#2c1710", 30);
  // Her pole goes straight through.
  iron.add(tube(1, 18), BRASS, { at: [0, 0.3, -0.14], size: [0.085, 4.6, 0.085] });
  for (let i = 0; i < 90; i++) {
    const a = i * 0.5;
    iron.add(ball(6, 5), i % 9 ? BRASS : RUST, { at: [Math.cos(a) * 0.088, -1.9 + i * 0.05, -0.14 + Math.sin(a) * 0.088], size: 0.03 });
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * 6.28;
    strut(bits, at(Math.cos(a) * 0.08, 0.74, -0.14 + Math.sin(a) * 0.08), at(Math.cos(a) * (0.17 + rng() * 0.07), 0.79 + rng() * 0.12, -0.14 + Math.sin(a) * 0.2), 0.035, "#3a2418", 0.004); // splinters
  }
  // Cracks across the brow.
  for (const points of [[at(-0.05, 0.72, 0.2), at(-0.12, 0.56, 0.52), at(-0.06, 0.45, 0.68), at(-0.14, 0.3, 0.88)], [at(0.2, 0.68, 0.18), at(0.15, 0.55, 0.48), at(0.22, 0.47, 0.56)]]) cord(bits, points, 0.011, "#050303");
  // What's left of the mane: wet rope and wire.
  for (let i = 0; i < 46; i++) {
    const side = i % 2 ? 1 : -1;
    const z = 0.12 - rng() * 0.6;
    const out = 0.55 + rng() * 0.45;
    cord(
      i % 6 ? bits : iron,
      [at(side * 0.04, 0.78, z), at(side * (0.25 + rng() * 0.2), 0.86 + rng() * 0.12, z + 0.05), at(side * out, 0.25 - rng() * 0.3, z), at(side * (out + (rng() - 0.5) * 0.3), -0.5 - rng() * 0.9, z + (rng() - 0.3) * 0.3)],
      0.012 + rng() * 0.022,
      ["#241a17", "#352620", "#15100f", RUST, "#2b1d16", "#1b1412"][i % 6]
    );
  }

  // One blind glass eye. In the other socket, something small is still on.
  const glare = new Pile();
  const where = (side: number): Vec => [side * 0.34, 0.22, 0.47];
  for (const side of [1, -1]) {
    const [x, y, z] = where(side);
    bits.add(ball(20, 14), "#060303", { at: [x, y, z - 0.06], size: [0.17, 0.17, 0.14] });
    for (let i = 0; i < 4; i++) drip(bits, [x + (i - 1.5) * 0.05, y - 0.13, z + 0.08 - Math.abs(i - 1.5) * 0.03], 0.1 + rng() * 0.4, 0.013, OIL);
  }
  glare.add(ball(22, 16), "#d6d2c0", { at: where(-1), size: 0.118 });
  glare.add(ball(12, 10), "#8fa0a0", { at: [-0.345, 0.215, 0.565], size: [0.05, 0.05, 0.03] }).add(ball(8, 6), "#100c0c", { at: [-0.346, 0.213, 0.588], size: 0.016 });
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7;
    cord(glare, [0.045, 0.08, 0.108].map((r, j) => at(-0.34 + Math.cos(a + j * 0.2) * r, 0.22 + Math.sin(a + j * 0.2) * r, 0.47 + Math.sqrt(0.1215 ** 2 - r * r))), 0.0035, "#8e1d16", 5);
  }
  glare.add(ball(12, 10), "#ff2a14", { at: [0.345, 0.215, 0.55], size: 0.036 }).add(ball(8, 6), "#ffd9c0", { at: [0.347, 0.215, 0.578], size: 0.015 });
  mesh(glare, bright, head);

  // ---- upper teeth: a horse's, long in the gum ----
  const teeth = new Pile();
  const tooth = (pile: Pile, [x, y, z]: Vec, long: number, turn: number, up: 1 | -1) =>
    pile.add(sculpt(new THREE.SphereGeometry(1, 14, 12), (p) => {
      const square = (n: number, by: number) => (Math.sign(n) * Math.abs(n) ** by) / 2;
      p.set(square(p.x, 0.6) * (0.82 + 0.18 * p.y * up), square(p.y, 0.7), square(p.z, 0.7));
    }), ["#6d5630", "#4b3820", TOOTH, TOOTH, "#8c7a50"][Math.floor(rng() * 5)], {
      at: [x, y + (up * long) / 2, z],
      turn: [(rng() - 0.5) * 0.25, turn, (rng() - 0.5) * 0.16],
      size: [0.088, long * 1.12, 0.075],
    });
  for (let i = -3; i <= 3; i++) if (i !== 2) tooth(teeth, [i * 0.085, -0.27, 1.38 - i * i * 0.022], 0.25 + rng() * 0.07, i * 0.16, -1);
  for (let i = 0; i < 8; i++) for (const side of [1, -1]) tooth(teeth, [side * (0.27 + i * 0.012), -0.25, 1.08 - i * 0.12], 0.17 + rng() * 0.06, side * 1.45, -1);
  // The molars you can see through the cheek.
  for (let i = 0; i < 5; i++) tooth(teeth, [0.3 + i * 0.012, 0.0, 0.98 - i * 0.11], 0.2, 1.4, -1);
  mesh(teeth, skin, head, 0.5);
  bits.add(ball(20, 10), "#1c0605", { at: [0, -0.33, 0.6], size: [0.27, 0.03, 0.78] });
  // Skin that didn't quite let go of the hole.
  for (let i = 0; i < 6; i++) cord(bits, [at(0.33 + i * 0.012, 0.11 - rng() * 0.03, 1.02 - i * 0.1), at(0.37 + i * 0.012, -0.05, 1.0 - i * 0.1), at(0.33 + i * 0.01, -0.24, 1.04 - i * 0.11)], 0.008 + rng() * 0.01, "#3d0f0b", 8);
  mesh(bits, skin, head);

  // ---- the lower jaw: no hide left at all ----
  const bare = new Pile();
  const lower = new Pile();
  for (const side of [1, -1]) {
    const hinge = at(side * 0.42, 0.02, 0);
    const bend = at(side * 0.34, -0.2, 0.42);
    const tip = at(side * 0.16, -0.1, 1.2);
    strut(bare, hinge, bend, 0.065, IRON, 0.05);
    strut(bare, bend, tip, 0.05, IRON, 0.042);
    strut(bare, hinge.clone().setY(-0.1), tip.clone().setY(-0.2), 0.022, RUST);
    // A piston, its rod bright from use.
    strut(bare, at(side * 0.47, -0.12, 0.05), at(side * 0.4, -0.22, 0.45), 0.045, SOOT);
    strut(bare, at(side * 0.4, -0.22, 0.45), at(side * 0.28, -0.18, 0.85), 0.018, "#9a9a9c");
    bare.add(tube(1, 18), IRON, { at: [side * 0.42, 0.02, 0], turn: [0, 0, Math.PI / 2], size: [0.13, 0.12, 0.13] });
    bare.add(tube(1, 6), RUST, { at: [side * 0.5, 0.02, 0], turn: [0, 0, Math.PI / 2], size: [0.06, 0.06, 0.06] });
    for (let i = 0; i < 7; i++) tooth(lower, [side * (0.19 + i * 0.022), -0.12 - i * 0.011, 1.08 - i * 0.1], 0.14 + rng() * 0.06, side * 1.4, 1);
    for (let i = 0; i < 4; i++) bare.add(ball(8, 6), RUST, { at: [side * (0.21 + i * 0.045), -0.14, 1.02 - i * 0.2], size: 0.024 });
  }
  for (const [z, w] of [[1.19, 0.17], [0.85, 0.24], [0.5, 0.33]]) strut(bare, at(-w, -0.15, z), at(w, -0.15, z), 0.03, z > 1 ? IRON : RUST);
  for (let i = -2; i <= 2; i++) tooth(lower, [i * 0.08, -0.1, 1.24 - i * i * 0.02], 0.22 + rng() * 0.09, i * 0.16, 1);
  // Cut cables, and oil running off the end.
  for (let i = 0; i < 11; i++) {
    const x = (rng() - 0.5) * 0.5;
    const z = 0.25 + rng() * 0.9;
    cord(bare, [at(x, -0.15, z), at(x * 1.3, -0.35 - rng() * 0.1, z + 0.08), at(x * 1.1 + (rng() - 0.5) * 0.2, -0.45 - rng() * 0.5, z + (rng() - 0.5) * 0.2)], 0.011 + rng() * 0.012, [SOOT, "#4d120d", RUST][i % 3]);
  }
  for (let i = 0; i < 9; i++) drip(lower, [(rng() - 0.5) * 0.36, -0.2, 1.05 + rng() * 0.15], 0.15 + rng() * 0.55, 0.013, OIL);
  mesh(bare, metal, jaw, 0.5);
  mesh(lower, skin, jaw, 0.4);
  // What used to be her tongue.
  const tongue = new Pile();
  cord(tongue, [at(0, 0, 0.1), at(0.05, -0.02, 0.5), at(0.12, -0.12, 0.95), at(0.27, -0.45, 1.12), at(0.3, -0.85, 1.05)], 0.055, "#3f0e0c", 30);
  cord(tongue, [at(-0.04, -0.03, 0.1), at(-0.02, -0.04, 0.5), at(0.07, -0.13, 0.96), at(0.22, -0.4, 1.16), at(0.24, -0.68, 1.1)], 0.02, IRON, 24);
  const lick = mesh(tongue, metal, jaw);
  // The throat.
  for (let i = 0; i < 9; i++) iron.add(ring(0.17), i % 2 ? "#2d0c0a" : IRON, { at: [0, -0.48 - i * 0.04, -0.02 - i * 0.13], size: [0.32 - i * 0.02, 0.34 - i * 0.02, 0.4] });
  mesh(iron, metal, head, 0.55);

  // ---- neck and chest, split open along the ribs ----
  const frame = new Pile();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.28;
    cord(frame, [at(Math.cos(a) * 0.3, -0.4, -0.5 + Math.sin(a) * 0.15), at(Math.cos(a) * 0.42, -1.1, -0.85), at(Math.cos(a + 0.4) * 0.6, -2, -1.1 + Math.sin(a) * 0.2)], 0.035 + (i % 3) * 0.018, [SOOT, RUST, IRON, "#3f0e0c"][i % 4]);
  }
  for (let i = 0; i < 6; i++) for (const side of [1, -1]) cord(frame, [at(side * 0.1, -1.45 - i * 0.22, -1.1), at(side * (0.8 + i * 0.04), -1.5 - i * 0.22, -0.9), at(side * (0.5 + rng() * 0.12), -1.68 - i * 0.22, -0.3)], 0.045, i % 2 ? "#8b7a5c" : RUST);
  mesh(frame, metal, body, 0.6);
  for (const side of [1, -1]) {
    const shoulder = new THREE.Mesh(peel(sculpt(new THREE.SphereGeometry(1, 48, 36), (p) => p.multiplyScalar(1 + wobble(p.x, p.y, p.z) * 0.06))), skin);
    shoulder.position.set(side * 1.0, -2.1, -1.2);
    shoulder.scale.set(0.62, 0.95, 0.6);
    body.add(shoulder);
  }

  // ---- hooves, soles first ----
  const hooves = [1, -1].map((side) => {
    const pile = new Pile();
    const leg = new Pile();
    pile.add(tube(0.74, 26), "#2c211b", { at: [0, 0, -0.16], turn: [Math.PI / 2, 0, 0], size: [0.34, 0.36, 0.34] });
    pile.add(ball(18, 10), "#120c0a", { at: [0, 0, 0.0], size: [0.24, 0.24, 0.05] });
    leg.add(ring(0.16, Math.PI * 1.55), IRON, { at: [0, 0, 0.03], turn: [0, 0, -0.9], size: [0.27, 0.27, 0.27] });
    for (let i = 0; i < 7; i++) {
      const a = -0.7 + i * 0.75;
      strut(leg, at(Math.cos(a) * 0.27, Math.sin(a) * 0.27, 0.04), at(Math.cos(a) * 0.28, Math.sin(a) * 0.28, 0.13 + rng() * 0.12), 0.018, RUST, 0.005); // nails working loose
    }
    strut(leg, at(0, 0, -0.3), at(side * 0.15, -0.55, -0.7), 0.08, IRON);
    strut(leg, at(side * 0.15, -0.55, -0.7), at(side * 0.1, -2.2, -1), 0.11, RUST, 0.09);
    leg.add(ball(14, 10), IRON, { at: [side * 0.15, -0.55, -0.7], size: 0.14 });
    const hoof = new THREE.Group();
    mesh(pile, skin, hoof, 0.6);
    mesh(leg, metal, hoof, 0.5);
    scene.add(hoof);
    return hoof;
  });

  return {
    body,
    head,
    glow: { color: "#b9d4e6", at: [-1.1, 1.25, 1.6] },
    pose({ time, here, come, rage, bite, swallow, aspect, calm }) {
      // Her neck is broken: the head swings round and snaps back.
      const snap = calm ? 0 : Math.round(Math.sin(here * 9)) * rage;
      head.rotation.set(lerp(-0.5, 0.2, come) + Math.sin(time * 57) * 0.08 * rage, -0.14 * come + Math.sin(time * 43) * 0.1 * rage, lerp(1.4, 0.16, come) + snap * 0.3 + Math.sin(time * 67) * 0.06 * rage);
      head.position.set(Math.sin(time * 73) * 0.05 * rage, 0.1 + Math.sin(time * 51) * 0.05 * rage + swallow * 0.6, 0);
      // The jaw hangs off one hinge and can't close straight.
      jaw.rotation.set(0.58 + come * 0.3 - bite * 0.5 + swallow * 0.4, 0.08, -0.2 - (calm ? 0 : Math.sin(time * 33) * 0.12 * rage));
      lick.rotation.z = calm ? 0 : Math.sin(time * 29) * 0.16;
      hooves.forEach((hoof, i) => {
        const side = i ? -1 : 1;
        const stamp = clamp((here + 0.08 - i * 0.07) / 0.1, 0, 1) ** 2;
        const wide = Math.min(1.3, 0.9 * aspect + 0.2);
        hoof.position.set(side * lerp(1.2, wide, stamp), lerp(-2.4, (aspect < 1 ? -1.35 : -0.55) + i * 0.2, stamp) + Math.sin(time * 44 + i) * 0.03 * rage, lerp(-2, 1, stamp));
        hoof.rotation.set(-0.15, side * -0.3, side * 0.2);
      });
    },
  };
}
