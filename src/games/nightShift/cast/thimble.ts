// Nan Thimble: a tortoise seamstress under a shell of quilt patches. Her neck
// is a lazy-tongs of steel, and her jaw is on slides.
import * as THREE from "three";
import { BRASS, DARK_STEEL, Pile, SOOT, STEEL, at, ball, buildArm, buildLegs, cord, innerSkull, near, ooze, ring, sculpt, strut, tube, wobble, type Actor, type Kit } from "./parts";

const MOSS = "#4f5638";
const BELLY = new THREE.Color("#77704f");
const PATCHES = ["#5a3350", "#b0803a", "#2f5a5c", "#8c4a38", "#47456e", "#79824a"].map((c) => new THREE.Color(c));
const THREAD = new THREE.Color("#d8cba8");
const { smoothstep, lerp } = THREE.MathUtils;

export function buildThimble(kit: Kit): Actor {
  const root = new THREE.Group();
  const neck = new THREE.Group(); // slides out with the head
  const head = new THREE.Group();
  const jaw = new THREE.Group();
  neck.position.set(0, 1.28, 0.2);
  head.position.set(0, 0.16, 0.12);
  head.scale.setScalar(0.33);
  root.add(neck);
  neck.add(head);
  head.add(jaw);

  // A blunt, heavy-lidded head, wider than it's tall.
  kit.shell(
    sculpt(new THREE.SphereGeometry(1, 72, 54), (p) => {
      const front = smoothstep(p.z, 0, 1);
      let depth = 1 + wobble(p.x, p.y, p.z) * 0.014 + 0.01 * Math.sin(p.y * 30 + p.x * 4) * near(p.z, -0.1, 0.3);
      for (const side of [1, -1]) {
        depth -= 0.17 * near(Math.hypot(p.x - side * 0.55, p.y - 0.32, p.z - 0.74), 0.08, 0.32);
        depth += 0.07 * near(Math.hypot(p.x - side * 0.6, (p.y - 0.62) * 1.8, p.z - 0.56), 0, 0.3);
      }
      p.set(p.x * (0.9 - 0.16 * front), p.y * 0.68 * (1 - 0.12 * front) + 0.05, p.z * 0.78 + front * 0.26).multiplyScalar(depth);
      if (p.y < -0.26) p.y = -0.26 + (p.y + 0.26) * 0.14;
    }),
    MOSS,
    head,
    (p, c) => {
      c.lerp(BELLY, near(p.y, -0.24, 0.02) * 0.7);
      const scale = Math.sin(p.x * 21 + Math.sin(p.y * 9)) * Math.sin(p.y * 23 + Math.sin(p.x * 8));
      c.multiplyScalar(1 - 0.28 * smoothstep(scale, 0.1, 0.4));
    },
    [[-0.5, 0.05, 0.62, 0.36], [0.4, 0.25, 0.86, 0.2], [0.55, -0.15, 0.6, 0.2]]
  );
  innerSkull(kit, head, [0, 0.06, 0.1], [0.7, 0.5, 0.68]);
  kit.shell(
    sculpt(new THREE.SphereGeometry(1, 48, 32), (p) => p.set(p.x * 0.66 * (1 - 0.18 * smoothstep(p.z, 0, 1)), p.y > 0 ? p.y * 0.04 - 0.05 : p.y * 0.27 - 0.05, p.z * 0.68 + 0.3)),
    "#837f50",
    jaw
  );

  // The frame's own mouth: two full rows, top and bottom, far too many teeth.
  const upper = new Pile();
  const lower = new Pile();
  for (const [pile, up] of [[upper, -1], [lower, 1]] as const) {
    for (let row = 0; row < 2; row++) {
      const count = 17 - row * 3;
      const [w, d] = [0.56 - row * 0.12, 0.72 - row * 0.15];
      for (let i = 0; i < count; i++) {
        const a = (i / (count - 1) - 0.5) * 2.8;
        const long = (0.17 + kit.rng() * 0.13) * (row ? 0.8 : 1);
        pile.add(new THREE.BoxGeometry(1, 1, 1), ["#8b8778", "#6b6455", "#9c9788", "#4f4638"][Math.floor(kit.rng() * 4)], { at: [Math.sin(a) * w, up * (long / 2 + 0.02), 0.24 + Math.cos(a) * d], turn: [0, a, (kit.rng() - 0.5) * 0.2], size: [0.066, long, 0.05] });
      }
      cord(pile, Array.from({ length: 9 }, (_, i) => at(Math.sin((i / 8 - 0.5) * 2.8) * w, 0.02 * up, 0.24 + Math.cos((i / 8 - 0.5) * 2.8) * d)), 0.032, DARK_STEEL, 28);
    }
  }
  kit.mesh(upper, kit.metal, head).position.y = -0.25;
  kit.mesh(lower, kit.metal, jaw);
  ooze(kit, head, Array.from({ length: 12 }, (_, i): [number, number, number] => [Math.sin((i / 11 - 0.5) * 2.6) * 0.54, -0.3, 0.24 + Math.cos((i / 11 - 0.5) * 2.6) * 0.7]), 0.75);
  // The slides the jaw runs down on.
  const slides = new Pile();
  for (const side of [1, -1]) {
    for (const z of [0.05, 0.3]) slides.add(tube(1, 12), z > 0.1 ? STEEL : BRASS, { at: [side * 0.6, -0.5, z], size: [0.032, 1, 0.032] });
    slides.add(tube(1, 12), DARK_STEEL, { at: [side * 0.3, -0.5, -0.1], size: [0.06, 1, 0.06] });
  }
  const rails = kit.mesh(slides, kit.metal, head);
  rails.position.y = -0.2;
  const gullet = new Pile();
  for (let i = 0; i < 7; i++) gullet.add(ring(0.15), i % 2 ? "#26282c" : DARK_STEEL, { at: [0, -0.4 - i * 0.1, -0.05 - i * 0.05], size: [0.34, 0.34, 0.4] });
  gullet.add(ball(18, 10), "#120606", { at: [0, -0.24, 0.45], size: [0.52, 0.03, 0.6] });
  kit.mesh(gullet, kit.metal, head);

  // Eyes behind cracked spectacles, and a knitted cap stuck with pins.
  const brass = new Pile();
  const shine = new Pile();
  const glow = new Pile();
  for (const side of [1, -1]) {
    shine.add(ball(22, 16), "#8f8258", { at: [side * 0.4, 0.25, 0.68], size: 0.15 }).add(ball(14, 10), "#20130d", { at: [side * 0.37, 0.24, 0.815], size: [0.05, 0.05, 0.03] });
    glow.add(ball(8, 6), "#ffb24a", { at: [side * 0.37, 0.24, 0.842], size: 0.017 });
    brass.add(ring(0.07), BRASS, { at: [side * 0.38, 0.23, 0.92], turn: [0, side * 0.2, 0], size: 0.235 });
    strut(brass, at(side * 0.6, 0.26, 0.87), at(side * 0.86, 0.28, 0.1), 0.02, BRASS);
    shine.add(ball(10, 8), SOOT, { at: [side * 0.1, 0.02, 1.0], size: [0.035, 0.025, 0.03] });
  }
  // She has no lids, so the whites have gone to veins.
  for (const side of [1, -1]) {
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7 + side;
      cord(shine, [0.06, 0.1, 0.135].map((r, j) => at(side * 0.4 + Math.cos(a + j * 0.25) * r, 0.25 + Math.sin(a + j * 0.25) * r, 0.68 + Math.sqrt(0.153 ** 2 - r * r))), 0.0045, "#5c100b", 4);
    }
  }
  cord(brass, [at(-0.15, 0.26, 0.96), at(0, 0.31, 0.99), at(0.15, 0.26, 0.96)], 0.018, BRASS, 8);
  for (const [x, y] of [[0.1, 0.12], [-0.06, 0.16], [0.12, -0.1]]) strut(brass, at(0.38, 0.23, 0.93), at(0.38 + x, 0.23 + y, 0.93), 0.004, "#e6ecec"); // the crack
  const cap = new Pile();
  for (let i = 0; i < 9; i++) cap.add(ring(0.12), i % 3 === 1 ? "#6f5228" : "#3b2436", { at: [0, 0.44 + i * 0.068, -0.12 - i * 0.02], turn: [Math.PI / 2 - 0.16, 0, 0], size: [0.76 * Math.cos(i * 0.16), 0.72 * Math.cos(i * 0.16), 0.55] });
  cap.add(ball(18, 12), "#6f5228", { at: [0, 1.08, -0.3], size: 0.15 });
  for (let i = 0; i < 11; i++) {
    const a = 0.3 + i * 0.26;
    const from = at(Math.cos(a) * 0.6, 0.72, -0.12 + Math.sin(a) * 0.5);
    const tip = from.clone().add(at(Math.cos(a) * 0.2, 0.18 + kit.rng() * 0.1, Math.sin(a) * 0.16));
    strut(brass, from, tip, 0.008, "#d5d9de");
    shine.add(ball(10, 8), ["#c23b3b", "#e3d9c0", "#3f8f8a"][i % 3], { at: [tip.x, tip.y, tip.z], size: 0.035 });
  }
  kit.mesh(cap, kit.felt, head);
  kit.mesh(brass, kit.metal, head);
  kit.mesh(shine, kit.gloss, head);
  const lit = kit.lit(glow, head);

  // ---- the quilted shell ----
  const seeds = Array.from({ length: 46 }, (_, i) => {
    const y = 1 - (i / 45) * 2;
    return at(Math.cos(i * 2.4) * Math.sqrt(1 - y * y), y, Math.sin(i * 2.4) * Math.sqrt(1 - y * y));
  });
  const shell = kit.shell(
    sculpt(new THREE.SphereGeometry(1, 84, 64), (p) => p.multiplyScalar(1 + 0.02 * Math.abs(wobble(p.x, p.y, p.z)))),
    "#000000",
    root,
    (p, c) => {
      let [first, second, patch] = [9, 9, 0]; // the two nearest patches
      seeds.forEach((s, i) => {
        const d = s.distanceTo(p);
        if (d < first) [second, first, patch] = [first, d, i];
        else if (d < second) second = d;
      });
      const seam = second - first;
      c.copy(PATCHES[(patch * 5) % 6]).multiplyScalar(0.55 + 0.45 * smoothstep(seam, 0, 0.14));
      if (seam > 0.035 && seam < 0.055) c.lerp(THREAD, 0.6);
    }
  );
  shell.position.set(0, 1.05, -0.2);
  shell.scale.set(0.66, 0.74, 0.44);
  const plate = kit.shell(new THREE.SphereGeometry(1, 40, 30), "#5f5a3e", root, (p, c) => c.multiplyScalar(1 - 0.4 * near(Math.abs(Math.sin(p.y * 6)), 0, 0.1)));
  plate.position.set(0, 0.95, 0.06);
  plate.scale.set(0.42, 0.5, 0.3);
  buildLegs(kit, root, { color: MOSS, x: 0.24, top: 0.52, r: 0.15, foot: "#4d5530" });
  const arms = [1, -1].map((side) => buildArm(kit, root, [side * 0.46, 1.16, 0.1], { color: MOSS, r: 0.105, upper: 0.32, fore: 0.3, finger: "#4d5530" }));
  const needle = new Pile();
  strut(needle, at(0, 0.24, 0.05), at(0, -0.85, 0.12), 0.016, "#c9ced6", 0.02);
  needle.add(ring(0.16), "#c9ced6", { at: [0, 0.3, 0.05], size: [0.03, 0.07, 0.03] });
  cord(needle, [at(0, 0.32, 0.05), at(0.14, 0.1, 0.1), at(0.05, -0.3, 0.16), at(0.2, -0.6, 0.1)], 0.006, "#c23b3b", 20);
  kit.mesh(needle, kit.metal, arms[0].hand).position.y = -0.1;

  // The neck: crossed bars that fold flat, drawn one unit long.
  const tongs = new Pile();
  for (let i = 0; i < 6; i++) {
    for (const side of [1, -1]) {
      strut(tongs, at(side * -0.1, 0, i / 6), at(side * 0.1, 0.02 * side, (i + 1) / 6), 0.016, side > 0 ? STEEL : DARK_STEEL);
      tongs.add(ball(8, 6), BRASS, { at: [side * 0.1, 0, i / 6], size: 0.026 });
    }
    tongs.add(ring(0.12), "#3a3d2a", { at: [0, 0, (i + 0.5) / 6], size: [0.1, 0.1, 0.08] });
  }
  const bars = kit.mesh(tongs, kit.metal, root);
  bars.position.set(0, 1.26, 0.02);

  return {
    root,
    head,
    arms,
    stare: (level) => (lit.material as THREE.MeshBasicMaterial).color.setScalar(level),
    pose({ time, open, fury }) {
      const drop = open * (0.78 + 0.05 * Math.sin(time * 74) * fury);
      jaw.position.set(0, -0.3 - drop, 0);
      jaw.rotation.x = open * 0.26;
      rails.scale.y = 0.1 + drop;
      const out = fury * 0.55;
      neck.position.z = 0.2 + out;
      neck.position.y = lerp(1.28, 1.4, fury);
      bars.scale.z = 0.3 + out;
      bars.rotation.x = -fury * 0.16;
    },
  };
}
