// Long Tally: a giraffe who delivered singing telegrams on roller skates.
// Most of the felt below the chest has worn through to the frame.
import * as THREE from "three";
import { BRASS, DARK_STEEL, Pile, SOOT, STEEL, at, ball, block, buildArm, cord, endoMouth, innerSkull, ooze, near, ring, sculpt, spine, strut, tube, wobble, type Actor, type Kit, type Paint } from "./parts";

const LILAC = "#6f6a7c";
const PLUM = new THREE.Color("#382a47");
const { smoothstep } = THREE.MathUtils;
const JOINTS = 5;

// Blotches with pale lines between them.
const blotch = (scale: number): Paint => (p, c) => {
  const [x, y, z] = [p.x * scale, p.y * scale, p.z * scale];
  const edge = Math.sin(x * 2.1 + Math.sin(y * 1.7) * 1.3) * Math.sin(y * 2.3 + Math.sin(z * 1.9 + x) * 1.2) + 0.35 * Math.sin(z * 2.7 + y);
  c.lerp(PLUM, smoothstep(Math.abs(edge), 0.2, 0.28) * 0.88);
};

export function buildTally(kit: Kit): Actor {
  const root = new THREE.Group();
  const hips = new THREE.Group(); // leans forward at a run
  hips.position.y = 0.98;
  root.add(hips);

  // ---- a neck of five links, each with a felt sleeve and a gap ----
  const links: THREE.Group[] = [];
  let parent: THREE.Object3D = hips;
  for (let i = 0; i < JOINTS; i++) {
    const link = new THREE.Group();
    link.position.set(0, i ? 0.2 : 0.56, 0.02);
    parent.add(link);
    const r = 0.115 - i * 0.008;
    const bones = new Pile();
    spine(bones, at(0, -0.03, 0), at(0, 0.2, 0), 0.042, 4);
    kit.mesh(bones, kit.metal, link);
    if (i !== 2) kit.shell(sculpt(new THREE.CylinderGeometry(r * 0.93, r, 0.165, 32, 8, true), (p) => p.multiplyScalar(1 + wobble(p.x * 4, p.y * 4, p.z * 4) * 0.02).setY(p.y + 0.1)), LILAC, link, blotch(14));
    links.push(link);
    parent = link;
  }
  const head = new THREE.Group();
  const jaw = new THREE.Group();
  head.position.set(0, 0.24, 0.05);
  head.scale.setScalar(0.24);
  jaw.position.set(0, -0.26, 0.05);
  head.add(jaw);
  links[JOINTS - 1].add(head);

  // Long in the face, with a soft square nose.
  kit.shell(
    sculpt(new THREE.SphereGeometry(1, 72, 54), (p) => {
      const front = smoothstep(p.z, 0, 1);
      let depth = 1 + wobble(p.x, p.y, p.z) * 0.012;
      for (const side of [1, -1]) {
        depth -= 0.2 * near(Math.hypot(p.x - side * 0.68, p.y - 0.34, p.z - 0.56), 0.08, 0.34);
        depth += 0.09 * near(Math.hypot(p.x - side * 0.6, (p.y - 0.68) * 1.6, p.z - 0.4), 0, 0.3);
      }
      const nose = smoothstep(p.z, 0.8, 1);
      p.set(p.x * 0.72 * (1 - 0.42 * front + 0.34 * nose), p.y * 0.78 * (1 - 0.4 * front + 0.24 * nose) - 0.1 * front, p.z * 0.66 + front ** 1.2 * 1.05).multiplyScalar(depth);
      if (p.y < -0.26) p.y = -0.26 + (p.y + 0.26) * 0.14;
    }),
    LILAC,
    head,
    (p, c) => {
      if (p.z < 0.7) blotch(4.4)(p, c);
      c.lerp(new THREE.Color("#857a76"), smoothstep(p.z, 0.75, 1.15) * 0.75);
    },
    [[0.38, 0.1, 0.75, 0.34], [-0.3, -0.05, 1.05, 0.26], [0, 0.6, 0.3, 0.2]]
  );
  innerSkull(kit, head, [0, 0.06, 0.1], [0.5, 0.56, 0.52]);
  ooze(kit, head, [1, -1].flatMap((side) => [0.42, 0.5].map((x): [number, number, number] => [side * x, 0.12, 0.7])), 0.5);
  kit.shell(
    sculpt(new THREE.SphereGeometry(1, 44, 30), (p) => p.set(p.x * 0.44 * (1 - 0.25 * smoothstep(p.z, 0, 1)), p.y > 0 ? p.y * 0.04 - 0.05 : p.y * 0.2 - 0.05, p.z * 0.8 + 0.7)),
    "#9d919d",
    jaw
  );
  endoMouth(kit, head, jaw, { wide: 0.33, deep: 1.0, from: 0.42, top: -0.25, teeth: 21, long: 0.27 });
  const bits = new Pile();
  const shine = new Pile();
  const iron = new Pile();
  const glow = new Pile();
  for (const side of [1, -1]) {
    // Ears that droop, and the two knobs on top: one straight, one on a spring.
    bits.add(sculpt(ball(18, 14), (p) => (p.y -= p.x * p.x * 0.3)), "#776d8c", { at: [side * 0.88, 0.34, -0.15], turn: [0, side * -0.3, side * -0.55], size: [0.38, 0.17, 0.09] });
    const top = side > 0 ? at(0.28, 1.22, -0.02) : at(-0.62, 1.05, 0.12);
    if (side > 0) strut(bits, at(0.24, 0.66, 0.02), top, 0.085, LILAC, 0.07);
    else cord(iron, Array.from({ length: 30 }, (_, i) => at(-0.24, 0.66, 0.02).lerp(top, i / 29).add(at(Math.cos(i * 1.2) * 0.07, 0, Math.sin(i * 1.2) * 0.07))), 0.015, STEEL, 90);
    shine.add(ball(18, 12), "#3a130d", { at: [top.x, top.y, top.z], size: 0.13 });
    // Long-lashed eyes, lit sour green.
    shine.add(ball(22, 16), "#16120f", { at: [side * 0.48, 0.24, 0.5], size: 0.19 });
    glow.add(ball(8, 6), "#e9ffb0", { at: [side * 0.52, 0.25, 0.685], size: 0.028 });
    for (let i = 0; i < 5; i++) strut(bits, at(side * (0.4 + i * 0.06), 0.42, 0.62 - i * 0.02), at(side * (0.4 + i * 0.1), 0.56, 0.78 - i * 0.05), 0.014, SOOT, 0.003);
    shine.add(ball(10, 8), SOOT, { at: [side * 0.15, 0.0, 1.66], size: [0.05, 0.04, 0.04] });
  }
  kit.mesh(bits, kit.felt, head);
  kit.mesh(shine, kit.gloss, head);
  kit.mesh(iron, kit.metal, head);
  const lit = kit.lit(glow, head);
  // A messenger's cap strap with no cap: just the badge.
  kit.mesh(new Pile().add(tube(1, 6), BRASS, { at: [0, 0.6, 0.55], turn: [1.1, 0, 0], size: [0.13, 0.04, 0.13] }), kit.metal, head);

  // ---- a narrow chest, holed, with the ribs showing ----
  const chest = sculpt(new THREE.SphereGeometry(1, 72, 56), (p) => p.set(p.x * (0.25 + p.y * 0.06), p.y * 0.36 + 0.28, p.z * 0.21));
  const faces = chest.index!.array;
  const { position } = chest.attributes;
  const torn = (i: number) => wobble(position.getX(i) * 2.6 + 1, position.getY(i) * 2.2, position.getZ(i) * 2.4) + near(position.getY(i), -0.05, 0.16) * 0.8 > 0.62;
  const kept: number[] = [];
  for (let i = 0; i < faces.length; i += 3) if (!torn(faces[i]) && !torn(faces[i + 1])) kept.push(faces[i], faces[i + 1], faces[i + 2]);
  chest.setIndex(kept);
  kit.shell(chest, LILAC, hips, blotch(9));
  const ribs = new Pile();
  spine(ribs, at(0, -0.1, -0.04), at(0, 0.62, 0), 0.05, 9);
  for (let i = 0; i < 5; i++) ribs.add(ring(0.09), i % 2 ? STEEL : DARK_STEEL, { at: [0, 0.06 + i * 0.1, 0], turn: [Math.PI / 2, 0, 0], size: [0.19, 0.15, 0.2] });
  ribs.add(block(), DARK_STEEL, { at: [0, -0.1, 0], size: [0.3, 0.1, 0.14] });
  kit.mesh(ribs, kit.metal, hips);
  // The satchel, still full.
  const bag = new Pile().add(block(), "#5b3a22", { at: [-0.3, -0.06, 0.06], turn: [0, 0.3, 0.1], size: [0.1, 0.24, 0.3] });
  cord(bag, [at(-0.27, 0.05, 0.1), at(0, 0.38, 0.22), at(0.22, 0.56, 0.04), at(0, 0.4, -0.22), at(-0.27, 0.05, -0.02)], 0.018, "#3f2817", 30);
  for (let i = 0; i < 6; i++) bag.add(block(), i % 2 ? "#d9cba4" : "#c7b98f", { at: [-0.3 + i * 0.008, 0.1 + kit.rng() * 0.05, -0.04 + i * 0.035], turn: [kit.rng() * 0.4, 0.3, kit.rng() * 0.5], size: [0.012, 0.16, 0.11] });
  kit.mesh(bag, kit.felt, hips);

  // ---- legs: bare rods, rags of felt, and skates ----
  const legs = [1, -1].map((side) => {
    const [thigh, shin] = [new THREE.Group(), new THREE.Group()];
    thigh.position.set(side * 0.13, -0.1, 0);
    shin.position.y = -0.42;
    hips.add(thigh);
    thigh.add(shin);
    const upper = new Pile();
    const lower = new Pile();
    const skate = new Pile();
    for (const x of [-0.025, 0.025]) {
      strut(upper, at(x, 0, 0), at(x, -0.42, 0), 0.016, STEEL);
      strut(lower, at(x, 0, 0), at(x, -0.36, 0), 0.015, DARK_STEEL);
    }
    upper.add(ball(12, 8), BRASS, { at: [0, -0.42, 0], size: 0.045 });
    kit.mesh(upper, kit.metal, thigh);
    kit.shell(sculpt(new THREE.CylinderGeometry(0.1, 0.075, 0.2, 24, 8, true), (p) => p.setY(p.y - 0.12 - (p.y < -0.05 ? Math.abs(Math.sin(Math.atan2(p.z, p.x) * 5)) * 0.07 : 0))), LILAC, thigh, blotch(12));
    kit.shell(sculpt(new THREE.CylinderGeometry(0.07, 0.06, 0.13, 24, 6, true), (p) => p.setY(p.y - (side > 0 ? 0.1 : 0.27))), LILAC, shin, blotch(12));
    skate.add(block(), "#a6392c", { at: [0, -0.38, 0.05], size: [0.11, 0.1, 0.26] }).add(block(), STEEL, { at: [0, -0.44, 0.05], size: [0.08, 0.02, 0.28] });
    for (const z of [-0.05, 0.14]) for (const x of [-0.045, 0.045]) skate.add(tube(1, 14), "#d8b04a", { at: [x, -0.475, z], turn: [0, 0, Math.PI / 2], size: [0.035, 0.03, 0.035] });
    kit.mesh(lower, kit.metal, shin);
    kit.mesh(skate, kit.gloss, shin);
    return { thigh, shin };
  });
  const arms = [1, -1].map((side) => buildArm(kit, hips, [side * 0.27, 0.48, 0], { color: "#7d7494", r: 0.06, upper: 0.34, fore: 0.32, finger: "#382a47" }));

  return {
    root,
    head,
    arms,
    stare: (level) => (lit.material as THREE.MeshBasicMaterial).color.setScalar(level),
    // `fury` here is how hard he is running; then he leans round the door.
    pose({ time, open, fury }) {
      const lean = 1 - fury;
      hips.rotation.x = 0.1 + fury * 0.42;
      hips.position.y = 0.98 + Math.abs(Math.sin(time * 15)) * 0.05 * fury;
      legs.forEach(({ thigh, shin }, i) => {
        const swing = Math.sin(time * 15 + i * Math.PI);
        thigh.rotation.x = -0.3 * fury - swing * 0.95 * fury;
        shin.rotation.x = fury * (0.5 + 0.7 * Math.max(0, swing));
      });
      arms.forEach(({ shoulder, elbow }, i) => {
        shoulder.rotation.x = Math.sin(time * 15 + i * Math.PI) * 1.1 * fury;
        elbow.rotation.x = -1.2 * fury;
      });
      // The neck trails a run like a whip, and folds sideways to look in.
      links.forEach((link, i) => link.rotation.set(-0.02 * fury + Math.sin(time * 15 - i * 0.8) * 0.08 * fury + lean * 0.1, 0, -lean * (i < 3 ? 0.34 : 0.1)));
      jaw.rotation.set(open * 1.05, open * 0.12, open * 0.3); // off one hinge
    },
  };
}
