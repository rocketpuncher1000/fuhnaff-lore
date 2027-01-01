// Lady Wick: a plush moth who sang by lantern light. Dusty cream felt, combs
// for antennae, eyes like two glass lampshades, and wings she wears as a cloak.
import * as THREE from "three";
import { BRASS, DARK_STEEL, Pile, SOOT, STEEL, at, ball, buildArm, buildLegs, cord, endoMouth, near, ring, sculpt, spine, strut, tube, wobble, type Actor, type Kit } from "./parts";

const CREAM = "#b9a98c";
const UMBER = new THREE.Color("#4a352b");
const TEAL = new THREE.Color("#1f4a4d");
const { smoothstep } = THREE.MathUtils;

export function buildWick(kit: Kit): Actor {
  const root = new THREE.Group();
  const head = new THREE.Group();
  const jaw = new THREE.Group();
  head.position.set(0, 1.58, 0.06);
  head.scale.setScalar(0.34);
  jaw.position.set(0, -0.3, 0.1);
  head.add(jaw);
  root.add(head);

  // Wide at the cheeks, with a boxy snout and a dark blaze up the brow.
  kit.shell(
    sculpt(new THREE.SphereGeometry(1, 96, 72), (p) => {
      const front = smoothstep(p.z, 0.1, 1);
      const snout = front * near(Math.hypot(p.x * 1.1, (p.y + 0.3) * 1.5), 0.2, 0.62);
      let depth = 1 + wobble(p.x, p.y, p.z) * 0.01;
      for (const side of [1, -1]) depth -= 0.2 * near(Math.hypot(p.x - side * 0.6, p.y - 0.26, p.z - 0.68), 0.15, 0.48);
      p.set(p.x * 0.98, p.y * 0.82 + 0.1, p.z * 0.8 + snout * 0.34).multiplyScalar(depth);
      if (p.y < -0.3) p.y = -0.3 + (p.y + 0.3) * 0.12;
    }),
    CREAM,
    head,
    (p, c) => {
      const blaze = near(Math.abs(p.x) - 0.1 - Math.max(0, p.y) * 0.24 + wobble(p.x, p.y, 0) * 0.03, 0, 0.05) * smoothstep(p.y, 0.16, 0.34);
      c.lerp(UMBER, blaze * 0.9).lerp(UMBER, near(Math.hypot(Math.abs(p.x) - 0.56, p.y - 0.3, (p.z - 0.55) * 0.6), 0.36, 0.5) * 0.85);
    }
  );
  kit.shell(
    sculpt(new THREE.SphereGeometry(1, 48, 30), (p) => p.set(p.x * 0.5 * (1 - 0.2 * smoothstep(p.z, 0, 1)), p.y > 0 ? p.y * 0.04 - 0.05 : p.y * 0.24 - 0.05, p.z * 0.55 + 0.42)),
    "#a39276",
    jaw
  );
  endoMouth(kit, head, jaw, { wide: 0.38, deep: 0.62, from: 0.28, top: -0.3, teeth: 13, long: 0.17 });

  // The lampshade eyes: a cage of brass over facets, lit from inside.
  const brass = new Pile();
  const felt = new Pile();
  const eyes = [1, -1].map((side) => {
    const eye = new THREE.Group();
    eye.position.set(side * 0.52, 0.28, 0.56);
    eye.rotation.y = side * 0.45;
    head.add(eye);
    const glass = new THREE.Mesh(new THREE.IcosahedronGeometry(0.33, 2), new THREE.MeshStandardMaterial({ color: "#2a1406", emissive: "#ff7a12", roughness: 0.12, flatShading: true }));
    eye.add(glass);
    const core = kit.lit(new Pile().add(ball(14, 10), "#fff1cf", { at: [side * -0.03, 0, 0.31], size: [0.035, 0.1, 0.05] }), eye);
    const cage = new Pile().add(ring(0.07), BRASS, { at: [0, 0, 0.08], size: 0.345 });
    for (let i = 0; i < 4; i++) {
      const lean = -0.9 + i * 0.6; // bars, like the ribs of a shade
      cord(cage, [-1.45, -0.9, -0.3, 0.3, 0.9, 1.45].map((a) => at(Math.cos(a) * Math.sin(lean), Math.sin(a), Math.cos(a) * Math.cos(lean)).multiplyScalar(0.345)), 0.012, BRASS, 16);
    }
    // A heavy lid, scowling.
    const lid = kit.shell(new THREE.SphereGeometry(0.385, 30, 14, 0, Math.PI * 2, 0, 1.2), "#4a382c", eye);
    lid.rotation.set(0.42, 0, side * 0.42);
    kit.mesh(cage, kit.metal, eye);
    return { glass: glass.material, core: core.material as THREE.MeshBasicMaterial };
  });
  felt.add(ball(16, 10), "#3a2a24", { at: [0, 0.0, 1.06], size: [0.13, 0.08, 0.07] });

  // Antennae like two combs, swept up and out.
  const combs = [1, -1].map((side) => {
    const comb = new THREE.Group();
    comb.position.set(side * 0.26, 0.82, 0.12);
    head.add(comb);
    const pile = new Pile();
    const curve = new THREE.CatmullRomCurve3([at(0, 0, 0), at(side * 0.28, 0.42, 0.1), at(side * 0.78, 0.68, 0.06), at(side * 1.25, 0.56, -0.08)]);
    pile.add(new THREE.TubeGeometry(curve, 24, 0.032, 7), "#3b2a20");
    for (let i = 2; i < 24; i++) {
      const p = curve.getPoint(i / 24);
      const along = curve.getTangent(i / 24);
      const long = 0.36 * Math.sin((i / 25) * Math.PI) ** 0.7;
      for (const way of [1, -1]) strut(pile, p, p.clone().add(at(-along.y * way, along.x * way, 0.1).multiplyScalar(long)).addScaledVector(along, long * 0.45), 0.02, "#7b6142", 0.006);
    }
    kit.mesh(pile, kit.felt, comb);
    return comb;
  });
  kit.mesh(brass.add(tube(1, 12), BRASS, { at: [0, 0.9, 0], size: [0.1, 0.12, 0.1] }), kit.metal, head);
  kit.mesh(felt, kit.gloss, head);

  // A ruff of felt scales, and a soft striped body.
  const ruff = new Pile();
  for (let row = 0; row < 4; row++) {
    const count = 22 - row;
    for (let i = 0; i < count; i++) {
      const a = ((i + row * 0.5) / count) * Math.PI * 2;
      const r = 0.15 + row * 0.055;
      ruff.add(ball(8, 6), ["#d4c6a8", "#bca888", "#cbbb9b"][(i * 7 + row) % 3], { at: [Math.cos(a) * r, 1.37 - row * 0.05, Math.sin(a) * r * 0.9 + 0.01], turn: [Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7], size: [0.055, 0.1, 0.05] });
    }
  }
  kit.mesh(ruff, kit.felt, root);
  kit.shell(
    sculpt(new THREE.SphereGeometry(1, 56, 48), (p) => p.set(p.x * (0.32 - p.y * 0.05), p.y * 0.44 + 0.92, p.z * 0.29)),
    CREAM,
    root,
    (p, c) => c.lerp(UMBER, smoothstep(Math.sin(p.y * 42), 0.2, 0.5) * near(p.y, 0.95, 1.05) * 0.8)
  );
  const frame = new Pile();
  spine(frame, at(0, 1.2, 0), at(0, 1.62, 0), 0.055);
  kit.mesh(frame, kit.metal, root);
  buildLegs(kit, root, { color: "#8f7d63", x: 0.16, top: 0.62, r: 0.11, foot: "#4a352b" });

  // The cloak: two wings with an eye on each.
  const wings = [1, -1].map((side) => {
    const wing = new THREE.Group();
    wing.position.set(side * 0.1, 1.3, -0.22);
    root.add(wing);
    const sheet = sculpt(new THREE.PlaneGeometry(1, 1, 40, 48), (p) => {
      const out = p.x + 0.5;
      const down = 0.5 - p.y;
      const edge = 0.5 + 0.34 * Math.sin(down * 2.6) + 0.03 * Math.sin(down * 34);
      p.set(side * out * edge, 0.14 * out - down * (1.02 + 0.12 * Math.sin(out * 5)), -0.1 * Math.sin(out * 3) + 0.02 * Math.sin(down * 20) * out);
    });
    const made = kit.shell(sheet, "#8d7a5f", wing, (p, c) => {
      const spot = Math.hypot((Math.abs(p.x) - 0.42) * 1.1, p.y + 0.38);
      c.lerp(UMBER, smoothstep(Math.sin(p.y * 15 + Math.abs(p.x) * 5), 0.55, 0.8) * 0.7).lerp(UMBER, near(spot, 0.17, 0.2)).lerp(TEAL, near(spot, 0.12, 0.14)).lerp(new THREE.Color("#c98a2b"), near(spot, 0.04, 0.06));
    });
    made.material = kit.felt.clone();
    made.material.side = THREE.DoubleSide;
    return wing;
  });

  const arms = [1, -1].map((side) => buildArm(kit, root, [side * 0.33, 1.2, 0.02], { color: "#a8977b", r: 0.085, upper: 0.34, fore: 0.32, finger: "#3f2f28" }));
  // Her lantern.
  const lantern = new THREE.Group();
  lantern.position.set(0, -0.3, 0.05);
  arms[1].hand.add(lantern);
  const cage = new Pile().add(tube(0.6, 12), BRASS, { at: [0, 0.13, 0], size: [0.1, 0.06, 0.1] }).add(tube(1, 12), BRASS, { at: [0, -0.13, 0], size: [0.1, 0.04, 0.1] }).add(ring(0.08), BRASS, { at: [0, 0.2, 0], size: 0.055 });
  for (let i = 0; i < 6; i++) strut(cage, at(Math.cos(i * 1.047) * 0.085, -0.12, Math.sin(i * 1.047) * 0.085), at(Math.cos(i * 1.047) * 0.075, 0.11, Math.sin(i * 1.047) * 0.075), 0.007, i % 2 ? STEEL : DARK_STEEL);
  cage.add(ball(8, 6), SOOT, { at: [0, -0.1, 0], size: 0.03 });
  kit.mesh(cage, kit.metal, lantern);
  const flame = kit.lit(new Pile().add(ball(12, 10), "#ffb14a", { size: [0.035, 0.07, 0.035] }), lantern);

  const lights: Actor["lights"] = (face, eye) => {
    eyes.forEach(({ glass, core }, i) => {
      const on = face * (i ? 1 : eye);
      glass.emissiveIntensity = 0.03 + on * 0.5;
      core.color.setScalar(0.02 + on);
    });
    (flame.material as THREE.MeshBasicMaterial).color.setScalar(0.04 + face);
  };
  return {
    root,
    head,
    arms,
    lights,
    pose({ time, open, fury }) {
      jaw.rotation.x = open * 0.72;
      wings.forEach((wing, i) => {
        const side = i ? -1 : 1;
        // Shut like a cloak, or beating.
        wing.rotation.set(0.05, side * (0.85 - fury * 0.75 + Math.sin(time * 52) * 0.3 * fury), side * fury * 0.55);
      });
      combs.forEach((comb, i) => (comb.rotation.z = Math.sin(time * (fury ? 61 : 3) + i * 2) * (0.03 + 0.09 * fury)));
    },
  };
}
