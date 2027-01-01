// Burlap Jack: a wind-up magician's hare in moth-eaten blue velvet. Something
// tore the top left of his face away (left as you look at him), and what's
// under it is clockwork, cable and one eye that won't stay in.
import * as THREE from "three";
import { Pile, ball, block, cone, ring, tube, type Vec } from "../three/pile";
import { IRON, RUST, SOOT, cord, drip, sculpt, strut, wobble, type Animatronic, type Kit } from "./scare";

const VELVET = new THREE.Color("#38506b");
const FADED = new THREE.Color("#697a88");
const THREAD = new THREE.Color("#2a2220");
const GORE = "#4a0d0a";
const SINEW = "#7a1d14";
const PLATE = "#77777a";
const BRASS = "#94702c";
const TOOTH = "#8d7c52";
const CABLES = ["#6e1712", "#17191c", "#8a6a1f", "#23394f", "#15100f", "#5b5d60"];

const { smoothstep, lerp, clamp } = THREE.MathUtils;
const at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// Above 0 is torn away. Taken on the ball the head is made from.
const tear = (x: number, y: number, z: number) =>
  Math.min(-x + 0.04 + 0.1 * Math.sin(y * 9) + 0.05 * Math.sin(y * 23 + 1), y + 0.1 + 0.09 * Math.sin(x * 11 + 1) + 0.05 * Math.sin(x * 27), z + 0.3 + 0.1 * Math.sin(y * 8));

// Nap worn down to the threads, in patches, with old stains.
function velvet(shape: THREE.BufferGeometry, stain = 0) {
  const { position } = shape.attributes;
  const colors = new Float32Array(position.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const worn = wobble(x * 0.9 + 1, y * 1.1, z * 0.9) * 0.6 + wobble(x * 2.7, y * 3.1, z * 2.2) * 0.3;
    c.copy(VELVET).lerp(FADED, smoothstep(worn, 0.05, 0.3)).lerp(THREAD, smoothstep(worn, 0.38, 0.5));
    c.multiplyScalar(1 - 0.45 * Math.abs(wobble(x * 2, y * 0.7, z * 2 + 1)) - stain * 0.25);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  shape.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return shape;
}

// The face: what's left of the hide, and the raw inside of it.
function hide() {
  const torn: number[] = [];
  const shape = sculpt(new THREE.SphereGeometry(1, 128, 96), (p) => {
    const { x, y, z } = p;
    const front = smoothstep(z, 0.15, 1);
    const rip = tear(x, y, z);
    torn.push(rip);
    let depth = 1 + wobble(x, y, z) * 0.014;
    depth -= 0.3 * (1 - smoothstep(Math.hypot(x - 0.52, (y - 0.3) * 1.1, z - 0.76), 0.05, 0.3)); // socket
    depth += 0.1 * (1 - smoothstep(Math.hypot(x - 0.5, (y - 0.64) * 1.8, z - 0.6), 0, 0.3)); // brow, drawn down
    for (const side of [1, -1]) depth += 0.17 * (1 - smoothstep(Math.hypot(x - side * 0.27, y + 0.26, z - 0.92), 0.02, 0.34)); // whisker pads
    depth -= 0.16 * (1 - smoothstep(Math.abs(x), 0, 0.07)) * smoothstep(-y, 0.1, 0.3) * front; // split lip
    depth += 0.08 * smoothstep(rip, -0.1, 0); // the edge curls out
    p.set(x * 0.72 * (1 - 0.3 * front), y * 0.84 * (1 - 0.3 * front) - 0.1 * front, z * 0.68 + front ** 1.5 * 0.42).multiplyScalar(depth);
    if (p.y < -0.36) p.y = -0.36 + (p.y + 0.36) * 0.15;
  });
  const faces = shape.index!.array;
  const kept: number[] = [];
  for (let i = 0; i < faces.length; i += 3) if (torn[faces[i]] + torn[faces[i + 1]] + torn[faces[i + 2]] < 0) kept.push(faces[i], faces[i + 1], faces[i + 2]);
  shape.setIndex(kept);
  velvet(shape);
  const { color } = shape.attributes;
  const c = new THREE.Color();
  const blood = new THREE.Color(GORE);
  torn.forEach((rip, i) => color.setXYZ(i, ...(c.fromBufferAttribute(color, i).lerp(blood, smoothstep(rip + wobble(i, 0, 0) * 0.02, -0.16, -0.02)).toArray() as Vec)));
  // The same skin from behind: drawn back to front, a little smaller, all raw.
  const inside = shape.clone();
  const back: number[] = [];
  for (let i = 0; i < kept.length; i += 3) back.push(kept[i], kept[i + 2], kept[i + 1]);
  inside.setIndex(back);
  inside.scale(0.97, 0.97, 0.97);
  inside.computeVertexNormals();
  for (let i = 0; i < torn.length; i++) inside.attributes.color.setXYZ(i, 0.09, 0.012, 0.01);
  return [shape, inside];
}

function gear(pile: Pile, [x, y, z]: Vec, r: number, teeth: number, color: string, lean = 0) {
  const turn: Vec = [Math.PI / 2 - lean, 0, 0];
  pile.add(ring(0.2), color, { at: [x, y, z], turn: [-lean, 0, 0], size: [r * 0.85, r * 0.85, r * 0.5] });
  pile.add(tube(1, 14), SOOT, { at: [x, y, z], turn, size: [r * 0.26, r * 0.4, r * 0.26] });
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    pile.add(block(), color, { at: [x + Math.cos(a) * r * 1.04, y + Math.sin(a) * r * 1.04, z], turn: [-lean, 0, a], size: [r * 0.24, r * 0.2, r * 0.2] });
  }
  for (let i = 0; i < 4; i++) pile.add(block(), color, { at: [x, y, z], turn: [-lean, 0, i * 0.785], size: [r * 1.5, r * 0.12, r * 0.1] });
}

// A coil from a to b.
function spring(pile: Pile, a: THREE.Vector3, b: THREE.Vector3, r: number, turns: number, color: string) {
  const points: THREE.Vector3[] = [];
  for (let i = 0; i <= turns * 8; i++) {
    const p = a.clone().lerp(b, i / (turns * 8));
    points.push(p.add(at(Math.cos(i * 0.785) * r, Math.sin(i * 0.785) * r, 0)));
  }
  cord(pile, points, r * 0.16, color, turns * 12);
}

export function buildBurlap({ scene, skin, metal, bright, rng, mesh }: Kit): Animatronic {
  const body = new THREE.Group();
  const head = new THREE.Group();
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.36, 0.05);
  head.add(jaw);
  const put = (shape: THREE.BufferGeometry, parent: THREE.Object3D) => {
    const made = new THREE.Mesh(shape, skin);
    made.frustumCulled = false;
    parent.add(made);
    return made;
  };

  // ---- the head ----
  for (const shape of hide()) put(shape, head);
  const iron = new Pile();
  const bits = new Pile();
  const glare = new Pile();

  // Under the torn half: a skull of plates, rods and works.
  iron
    .add(ball(28, 20), PLATE, { at: [-0.17, 0.18, -0.04], size: [0.4, 0.5, 0.46] })
    .add(ring(0.17), PLATE, { at: [-0.31, 0.2, 0.47], turn: [0.05, -0.3, 0], size: 0.19 })
    .add(ring(0.1), RUST, { at: [-0.31, 0.2, 0.39], turn: [0.05, -0.3, 0], size: 0.225 });
  strut(iron, at(-0.03, 0.66, 0.24), at(-0.06, 0.1, 0.72), 0.046, PLATE);
  strut(iron, at(-0.5, 0.5, 0.12), at(-0.08, 0.5, 0.5), 0.058, PLATE); // brow bar
  strut(iron, at(-0.58, 0.06, 0.1), at(-0.2, -0.05, 0.76), 0.056, PLATE); // cheekbone
  strut(iron, at(-0.55, 0.45, 0.06), at(-0.57, -0.1, 0.1), 0.045, RUST);
  strut(iron, at(-0.46, 0.0, 0.4), at(-0.4, -0.3, 0.45), 0.02, "#98989a");
  gear(iron, [-0.27, 0.58, 0.28], 0.15, 12, BRASS, 0.7);
  gear(iron, [-0.48, 0.4, 0.22], 0.09, 9, "#7d5a26", 0.3);
  gear(iron, [-0.08, 0.33, 0.53], 0.085, 9, BRASS, 0.2);
  for (const [x, y, z] of [[-0.03, 0.66, 0.24], [-0.06, 0.1, 0.72], [-0.5, 0.5, 0.12], [-0.58, 0.06, 0.1], [-0.2, -0.05, 0.74]] as Vec[]) iron.add(ball(10, 8), RUST, { at: [x, y, z], size: 0.052 });
  spring(iron, at(-0.44, -0.02, 0.36), at(-0.14, -0.08, 0.6), 0.04, 7, "#8d8d90");

  // Cables packed in behind, and pulled out through the hole.
  for (let i = 0; i < 17; i++) {
    const [x, y] = [-0.1 - rng() * 0.42, 0.62 - rng() * 0.6];
    cord(iron, [at(x, y, 0.1), at(x - 0.05 + rng() * 0.14, y + 0.04, 0.34 + rng() * 0.12), at(x + (rng() - 0.5) * 0.3, y - 0.12 - rng() * 0.15, 0.3 + rng() * 0.16), at(x + (rng() - 0.5) * 0.3, y - 0.35, 0.1)], 0.011 + rng() * 0.013, CABLES[i % 6]);
  }
  const loose = new THREE.Group();
  loose.position.set(-0.36, 0.05, 0.45);
  head.add(loose);
  const dangling = new Pile();
  for (let i = 0; i < 15; i++) {
    const [x, out, long] = [(rng() - 0.5) * 0.3, 0.1 + rng() * 0.2, 0.3 + rng() * 0.75];
    const end = at(x * 1.7 - 0.05 + (rng() - 0.5) * 0.16, -long, out * 0.6);
    cord(dangling, [at(x, 0.05, -0.16), at(x * 1.1, 0.03 + rng() * 0.07, out), at(x * 1.4 - 0.04, -long * 0.5, out * 1.1), end], 0.011 + rng() * 0.012, CABLES[i % 6]);
    for (let j = 0; j < 3; j++) strut(dangling, end, at(end.x + (rng() - 0.5) * 0.06, end.y - 0.06, end.z + (rng() - 0.5) * 0.05), 0.004, "#a5713a"); // bare copper
  }
  mesh(dangling, metal, loose, 0.25);

  // Strings of glue and stuffing still holding the edge of the tear.
  for (let i = 0; i < 11; i++) {
    const y = 0.6 - i * 0.06;
    const z = 0.38 + Math.sin(i * 0.29) * 0.34;
    cord(bits, [at(0.03 + rng() * 0.03, y, z + 0.06), at(-0.06, y - 0.05 - rng() * 0.05, z), at(-0.14 - rng() * 0.12, y - 0.02 + (rng() - 0.5) * 0.14, z - 0.12)], 0.006 + rng() * 0.011, i % 3 ? SINEW : GORE, 8);
  }
  for (let i = 0; i < 12; i++) drip(bits, [-0.44 + i * 0.037, -0.08 - rng() * 0.05, 0.52 + i * 0.03], 0.08 + rng() * 0.34, 0.012, GORE);
  // Stitches across the half that stayed on.
  cord(bits, [at(0.1, 0.66, 0.4), at(0.24, 0.5, 0.56), at(0.24, 0.3, 0.66)], 0.012, "#0b0707");
  for (let i = 0; i < 6; i++) strut(bits, at(0.09 + i * 0.025, 0.6 - i * 0.055, 0.5 + i * 0.035), at(0.21 + i * 0.025, 0.63 - i * 0.055, 0.46 + i * 0.035), 0.009, "#c0b190");

  // The eye he can still shut, nearly.
  bits.add(ball(22, 16), "#050304", { at: [0.34, 0.2, 0.52], size: [0.17, 0.17, 0.14] });
  glare.add(ball(14, 10), "#f2e6b8", { at: [0.325, 0.165, 0.658], size: [0.036, 0.036, 0.022] });
  const lid = put(velvet(sculpt(new THREE.SphereGeometry(0.185, 26, 12, 0, Math.PI * 2, 0, 1.25), () => {}), 1), head);
  lid.position.set(0.345, 0.2, 0.53);
  lid.rotation.set(0.5, 0, 0.35);
  for (let i = 0; i < 4; i++) drip(bits, [0.28 + i * 0.045, 0.06, 0.64 - i * 0.02], 0.12 + rng() * 0.3, 0.011, "#0d0605");

  // Nose, and whiskers like fuse wire.
  bits.add(ball(18, 12), "#1b0f12", { at: [0.02, -0.09, 1.1], size: [0.095, 0.06, 0.06] });
  for (const side of [1, -1]) for (let i = 0; i < 5; i++) cord(iron, [at(side * 0.2, -0.2 - i * 0.03, 1.0), at(side * 0.5, -0.17 - i * 0.05, 1.08), at(side * (0.72 + rng() * 0.25), -0.28 - i * 0.07 - rng() * 0.1, 0.95)], 0.0055, "#8a8478", 8);

  // ---- teeth ----
  const teeth = new Pile();
  for (const side of [1, -1]) {
    // Two front teeth that never stopped growing. One has split.
    teeth.add(sculpt(new THREE.BoxGeometry(0.115, 0.5, 0.06, 5, 12, 3), (p) => {
      p.z -= (p.y - 0.25) ** 2 * 0.35 + p.x * p.x * 5;
      p.x *= 1 - 0.25 * smoothstep(-p.y, 0, 0.25);
      if (p.y < -0.2) p.y += Math.sin(p.x * 60 + side) * 0.025 + (side < 0 ? 0.13 : 0);
    }), TOOTH, { at: [side * 0.064, -0.56, 0.97], turn: [0.1, 0, side * 0.05] });
    for (let i = 0; i < 8; i++) teeth.add(cone(9), i % 3 ? TOOTH : "#5f4b2a", { at: [side * (0.2 + i * 0.032), -0.46 - rng() * 0.03, 0.9 - i * 0.1], turn: [Math.PI + (rng() - 0.5) * 0.3, 0, (rng() - 0.5) * 0.3], size: [0.036, 0.16 + rng() * 0.12, 0.036] });
  }
  for (let i = 0; i < 7; i++) drip(teeth, [-0.1 + i * 0.033, -0.33, 1.0], 0.1 + rng() * 0.28, 0.008, GORE);
  mesh(teeth, skin, head, 0.9);
  bits.add(ball(20, 10), "#150303", { at: [0, -0.37, 0.4], size: [0.38, 0.05, 0.6] });
  for (let i = 0; i < 9; i++) iron.add(ring(0.17), i % 2 ? "#3a0c09" : SOOT, { at: [0, -0.52 - i * 0.04, 0.02 - i * 0.12], size: [0.3 - i * 0.015, 0.32 - i * 0.015, 0.4] });
  mesh(bits, skin, head);
  mesh(glare, bright, head);
  mesh(iron, metal, head, 0.4);

  // ---- the jaw: velvet on one side, bare on the other ----
  const chin = put(velvet(sculpt(new THREE.SphereGeometry(1, 48, 32), (p) => {
    const { x, y, z } = p;
    const hollow = y > -0.1 ? 0.15 : 1;
    p.set(x * 0.4 * (1 - 0.35 * smoothstep(z, 0, 1)), (y * 0.2 * hollow - 0.13) * (1 + wobble(x, y, z) * 0.05), z * 0.55 + 0.38);
    if (x < -0.15) p.y -= 0.02;
  }), 0.6), jaw);
  chin.scale.set(1, 1, 1);
  const lower = new Pile();
  const bare = new Pile();
  for (const side of [1, -1]) {
    strut(bare, at(side * 0.47, 0.1, -0.1), at(side * 0.38, -0.12, 0.25), 0.05, IRON);
    strut(bare, at(side * 0.38, -0.12, 0.25), at(side * 0.14, -0.11, 0.92), 0.038, side < 0 ? IRON : SOOT);
    bare.add(tube(1, 16), RUST, { at: [side * 0.48, 0.1, -0.1], turn: [0, 0, Math.PI / 2], size: [0.1, 0.1, 0.1] });
    lower.add(block(), "#8a7b55", { at: [side * 0.05, 0.03, 0.9], turn: [0.25, 0, side * -0.07], size: [0.085, 0.3, 0.045] });
    for (let i = 0; i < 7; i++) lower.add(cone(9), i % 3 ? TOOTH : "#5f4b2a", { at: [side * (0.17 + i * 0.03), -0.02, 0.84 - i * 0.1], turn: [(rng() - 0.5) * 0.3, 0, (rng() - 0.5) * 0.3], size: [0.034, 0.17 + rng() * 0.1, 0.034] });
  }
  lower.add(ball(20, 12), "#4c1210", { at: [0.03, -0.05, 0.5], turn: [-0.15, 0, 0], size: [0.15, 0.05, 0.42] });
  for (let i = 0; i < 9; i++) drip(lower, [-0.24 + i * 0.06, -0.26, 0.8 - Math.abs(i - 4) * 0.04], 0.1 + rng() * 0.42, 0.012, GORE);
  mesh(lower, skin, jaw, 0.4);
  mesh(bare, metal, jaw, 0.4);

  // ---- the eye that won't stay in, on its spring ----
  const eye = new THREE.Group();
  const white = new Pile();
  white.add(ball(26, 18), "#fff6dc", { size: 0.15 });
  white.add(ball(16, 10), "#9fd0d8", { at: [0, 0, 0.118], size: [0.068, 0.068, 0.04] }).add(ball(10, 8), "#050505", { at: [0, 0, 0.15], size: [0.026, 0.026, 0.014] });
  for (let i = 0; i < 13; i++) {
    const a = i * 0.483;
    cord(white, [0.075, 0.105, 0.135].map((r, j) => at(Math.cos(a + Math.sin(i * 3 + j) * 0.14) * r, Math.sin(a + Math.sin(i * 3 + j) * 0.14) * r, Math.sqrt(0.153 ** 2 - r * r))), 0.0038, "#98170f", 6);
  }
  mesh(white, metal, eye);
  head.add(eye);
  const coil = new Pile();
  spring(coil, at(0, 0, 0), at(0, 0, 1), 0.06, 9, "#8d8d90");
  cord(coil, [at(0, 0, 0), at(0.03, -0.03, 0.4), at(0, 0, 1)], 0.022, SINEW);
  const stalk = mesh(coil, metal, head);
  stalk.position.set(-0.31, 0.2, 0.3);

  // ---- ears: one of moth-eaten velvet, one stripped to the rods ----
  const ears = [1, -1].map((side) => {
    const ear = new THREE.Group();
    ear.position.set(side * 0.27, 0.66, -0.12);
    head.add(ear);
    const rods = new Pile();
    const tip = at(side * 0.05, 1.5, -0.1);
    if (side > 0) {
      const flap = sculpt(new THREE.SphereGeometry(1, 40, 48), (p) => {
        const up = (p.y + 1) / 2;
        const hollow = p.z > 0 ? -0.35 : 1;
        p.set(p.x * 0.19 * (0.55 + Math.sin(up * 2.6) * 0.55) + up * up * 0.16 + wobble(0, p.y, 0) * 0.012, up * 1.5, p.z * 0.07 * hollow + (p.x * p.x) * 0.07 - up * up * 0.12);
      });
      put(velvet(flap), ear);
      const lining = new Pile();
      lining.add(sculpt(new THREE.SphereGeometry(1, 20, 24), (p) => p.set(p.x * 0.095 + ((p.y + 1) / 2) ** 2 * 0.15, 0.12 + (p.y + 1) * 0.58, p.z * 0.014 + 0.012 - ((p.y + 1) / 2) ** 2 * 0.1)), "#5a3038");
      for (let i = 0; i < 5; i++) lining.add(ball(10, 8), "#0a0606", { at: [0.02 + rng() * 0.1, 0.3 + i * 0.22, 0.015 - i * 0.018], size: [0.02 + rng() * 0.03, 0.03 + rng() * 0.04, 0.02] }); // moth holes
      mesh(lining, skin, ear, 0.5);
    } else {
      cord(rods, [at(0.08, 0, 0), at(0.13, 0.6, 0), at(0.04, 1.2, -0.06), tip], 0.022, IRON, 20);
      cord(rods, [at(-0.08, 0, 0), at(-0.17, 0.6, 0), at(-0.14, 1.2, -0.06), tip], 0.022, IRON, 20);
      for (let i = 1; i < 7; i++) strut(rods, at(0.11 - i * 0.008, i * 0.19, -0.01 * i), at(-0.14, i * 0.2, -0.01 * i), 0.013, RUST);
      for (let i = 0; i < 4; i++) cord(rods, [at(0, 0, 0.03), at(0.05 - i * 0.05, 0.5, 0.05), at(-0.1 + i * 0.04, 1, 0), at(-0.2 + i * 0.14, 1.2 - i * 0.25, 0.14)], 0.012, CABLES[i]);
      mesh(rods, metal, ear, 0.4);
      const rags = new Pile();
      for (let i = 0; i < 7; i++) rags.add(sculpt(new THREE.PlaneGeometry(0.2, 0.3, 6, 8), (p) => p.set(p.x * (1 - smoothstep(-p.y, 0, 0.17) * 0.8), p.y - 0.1, Math.sin(p.x * 22 + i) * 0.03 + 0.02)), i % 2 ? "#33506f" : "#22354c", { at: [-0.04 + (rng() - 0.5) * 0.16, 0.2 + i * 0.15, 0.02], turn: [0, 0, (rng() - 0.5) * 0.9] });
      mesh(rags, skin, ear, 0.5);
    }
    return ear;
  });

  // ---- a stage ruff gone brown, and the chest under it, unpicked ----
  const ruff = new Pile();
  for (let layer = 0; layer < 2; layer++) {
    ruff.add(sculpt(new THREE.TorusGeometry(0.72 + layer * 0.16, 0.24, 8, 150), (p) => {
      const a = Math.atan2(p.y, p.x);
      const out = Math.hypot(p.x, p.y) - 0.72 - layer * 0.16;
      p.z = p.z * 0.25 + Math.sin(a * 24) * 0.1 * (out * 2 + 0.55);
      p.multiplyScalar(1 + wobble(Math.cos(a), Math.sin(a), 0) * 0.03);
    }), layer ? "#4f4636" : "#857a62", { at: [0, -1.02 - layer * 0.14, -0.55], turn: [1.2, 0, 0], size: [1, 0.8, 1] });
  }
  mesh(ruff, skin, body, 0.9);
  const frame = new Pile();
  for (let i = 0; i < 9; i++) cord(frame, [at((i - 4) * 0.05, -0.4, -0.3), at((i - 4) * 0.07, -1, -0.5), at((i - 4) * 0.1, -2, -0.55 + rng() * 0.2), at((i - 4) * 0.13, -3, -0.5)], 0.035, [GORE, SOOT, RUST][i % 3]);
  for (let i = 0; i < 6; i++) for (const side of [1, -1]) cord(frame, [at(side * 0.06, -1.5 - i * 0.2, -0.75), at(side * 0.55, -1.48 - i * 0.2, -0.5), at(side * (0.3 + rng() * 0.1), -1.62 - i * 0.2, -0.1)], 0.035, i % 2 ? "#8b7a5c" : IRON);
  gear(frame, [0.05, -1.75, -0.25], 0.2, 14, BRASS);
  mesh(frame, metal, body, 0.5);
  for (const side of [1, -1]) {
    const flank = put(velvet(sculpt(new THREE.SphereGeometry(1, 44, 40), (p) => p.multiplyScalar(1 + wobble(p.x, p.y, p.z) * 0.05)), 0.5), body);
    flank.position.set(side * 0.82, -2.25, -0.75);
    flank.scale.set(0.5, 1.05, 0.55);
  }

  // ---- paws, the fingers worn through ----
  const paws = [1, -1].map((side) => {
    const paw = new THREE.Group();
    const palm = put(velvet(sculpt(new THREE.SphereGeometry(1, 32, 24), (p) => p.multiplyScalar(1 + wobble(p.x, p.y, p.z) * 0.06)), 0.4), paw);
    palm.scale.set(0.23, 0.27, 0.13);
    const sleeve = put(velvet(new THREE.CylinderGeometry(0.12, 0.17, 1.5, 24, 8), 0.5), paw);
    sleeve.position.set(side * 0.1, -0.95, -0.3);
    sleeve.rotation.set(0.35, 0, side * 0.13);
    const pads = new Pile();
    const bones = new Pile();
    pads.add(ball(16, 10), "#140a0a", { at: [0.02, -0.03, 0.1], turn: [0, 0, 0.5], size: [0.07, 0.13, 0.045] });
    for (let i = 0; i < 4; i++) {
      const lean = (i - 1.5) * 0.36;
      const from = at(Math.sin(lean) * 0.2, Math.cos(lean) * 0.22, 0.02);
      const knuckle = at(Math.sin(lean) * 0.43, Math.cos(lean) * 0.5, 0.1);
      const end = at(Math.sin(lean * 1.15) * 0.58, Math.cos(lean) * 0.7, 0.27);
      strut(pads, from, knuckle, 0.072, i % 2 ? "#2c3f55" : "#22344a", 0.055);
      pads.add(ball(10, 8), "#22344a", { at: [knuckle.x, knuckle.y, knuckle.z], size: 0.06 });
      strut(bones, knuckle, end, 0.03, IRON, 0.024);
      bones.add(ball(8, 6), RUST, { at: [end.x, end.y, end.z], size: 0.036 });
      strut(bones, end, at(end.x * 1.06, end.y + 0.07, end.z + 0.16), 0.026, "#8d8268", 0.002);
    }
    mesh(pads, skin, paw, 0.7);
    mesh(bones, metal, paw, 0.4);
    scene.add(paw);
    return paw;
  });

  return {
    body,
    head,
    glow: { color: "#c3d8e8", at: [-0.9, 1.1, 1.7] },
    pose({ time, here, come, rage, bite, swallow, aspect, calm }) {
      const t = calm ? 0 : time;
      // He moves like a toy with a slipping gear: held, then somewhere else.
      const tick = calm ? 0 : Math.floor(Math.max(0, here) * 11);
      const jolt = (n: number) => (calm ? 0 : Math.sin(tick * 12.9 + n * 4.7)) * rage;
      head.rotation.set(lerp(0.7, 0.1, come) + jolt(1) * 0.1 + Math.sin(t * 70) * 0.03 * rage, lerp(-0.8, 0.1, come) + jolt(2) * 0.2, lerp(-0.9, -0.1, come) + jolt(3) * 0.28);
      head.position.set(jolt(4) * 0.06, -0.02 + jolt(5) * 0.05 + swallow * 0.55, 0);
      // His teeth chatter.
      jaw.rotation.x = 0.28 + come * 0.42 - bite * 0.2 - (calm ? 0 : Math.abs(Math.sin(t * 46)) * 0.16 * rage) + swallow * 0.45;
      // The eye springs out at you, then hangs there swinging.
      const out = calm || here < 0.16 ? 0 : 0.42 * (1 - Math.exp(-(here - 0.16) * 14) * Math.cos((here - 0.16) * 34));
      eye.position.set(-0.31 + Math.sin(t * 19) * 0.12 * out, 0.2 - out * 0.35, 0.44 + out);
      eye.rotation.set(Math.sin(t * 31) * 0.3 * out, 0.1 + Math.sin(t * 27) * 0.5 * out, 0);
      stalk.lookAt(head.localToWorld(eye.position.clone()));
      stalk.scale.z = Math.max(0.05, stalk.position.distanceTo(eye.position) - 0.1);
      loose.rotation.set(Math.sin(t * 24) * 0.12 * rage, 0, Math.sin(t * 17) * 0.2 * rage);
      ears[0].rotation.set(-0.1 + Math.sin(t * 21) * 0.12 * rage, 0, -0.12 - bite * 0.2);
      ears[1].rotation.set(-0.1, 0, 0.24 + jolt(6) * 0.25);
      paws.forEach((paw, i) => {
        const side = i ? -1 : 1;
        const grab = clamp((here + 0.08 - i * 0.06) / 0.11, 0, 1) ** 2;
        const wide = Math.min(1.3, 0.92 * aspect + 0.16);
        paw.position.set(side * lerp(1.7, wide, grab), lerp(-2.6, (aspect < 1 ? -1.3 : -0.75) + i * 0.18, grab) + Math.sin(t * 42 + i * 2) * 0.025 * rage, lerp(-2, 0.95, grab));
        paw.rotation.set(0.1 - grab * 0.3, side * -0.25, side * (0.4 - grab * 0.25) + jolt(7 + i) * 0.1);
      });
    },
  };
}
