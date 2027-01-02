// Oompah Otis: a walrus the size of a wardrobe, wound up in his own sousaphone.
import * as THREE from "three";
import { BRASS, DARK_STEEL, Pile, SOOT, STEEL, at, ball, block, buildArm, buildLegs, cord, endoMouth, innerSkull, ooze, near, ring, sculpt, spine, strut, tube, wobble, type Actor, type Kit } from "./parts";

const SLATE = "#465359";
const PALE = new THREE.Color("#77796e");
const IVORY = "#8f8260";
const { smoothstep, lerp } = THREE.MathUtils;

export function buildOtis(kit: Kit): Actor {
  const root = new THREE.Group();
  const head = new THREE.Group();
  const jaw = new THREE.Group();
  head.position.set(0, 1.72, 0.4);
  head.scale.setScalar(0.38);
  jaw.position.set(0, -0.34, 0.08);
  head.add(jaw);
  root.add(head);

  // A head like a boulder, sliding straight into the neck.
  kit.shell(
    sculpt(new THREE.SphereGeometry(1, 72, 54), (p) => {
      let depth = 1 + wobble(p.x, p.y, p.z) * 0.012;
      for (const side of [1, -1]) {
        depth -= 0.2 * near(Math.hypot(p.x - side * 0.48, p.y - 0.3, p.z - 0.8), 0.06, 0.28); // sockets
        depth += 0.1 * near(Math.hypot(p.x - side * 0.46, (p.y - 0.62) * 1.7, p.z - 0.62), 0, 0.34); // brows
      }
      depth += 0.012 * Math.sin(p.y * 34) * smoothstep(p.y, 0.5, 0.8); // folds
      p.set(p.x * (0.9 - p.y * 0.14), p.y * 0.86, p.z * 0.82).multiplyScalar(depth);
      if (p.y < -0.34) p.y = -0.34 + (p.y + 0.34) * 0.14;
    }),
    SLATE,
    head,
    (p, c) => c.lerp(PALE, near(Math.hypot(p.x, p.y + 0.25, p.z - 0.8), 0.3, 0.7) * 0.7).multiplyScalar(1 - 0.35 * near(Math.hypot(Math.abs(p.x) - 0.42, p.y - 0.26, p.z - 0.62), 0.1, 0.3)),
    [[0.46, 0.2, 0.55, 0.42], [0.1, 0.72, 0.5, 0.2], [-0.7, -0.1, 0.35, 0.24], [0, 0.1, 0.82, 0.2]]
  );
  innerSkull(kit, head, [0, 0.1, 0.02], [0.72, 0.66, 0.64]);
  kit.shell(
    sculpt(new THREE.SphereGeometry(1, 48, 32), (p) => p.set(p.x * 0.6 * (1 - 0.22 * smoothstep(p.z, 0, 1)), p.y > 0 ? p.y * 0.04 - 0.06 : p.y * 0.34 - 0.06, p.z * 0.68 + 0.36)),
    "#5d7178",
    jaw
  );
  endoMouth(kit, head, jaw, { wide: 0.46, deep: 0.58, from: 0.2, top: -0.33, teeth: 15, long: 0.24 });

  // Whisker pads and their bristles.
  const pads = new THREE.Group();
  head.add(pads);
  for (const side of [1, -1]) {
    const pad = kit.shell(sculpt(new THREE.SphereGeometry(1, 40, 30), (p) => p.multiplyScalar(1 + wobble(p.x * 2, p.y * 2, p.z) * 0.02)), "#77756a", pads, (p, c) => c.multiplyScalar(1 - 0.7 * smoothstep(Math.sin(p.x * 17) * Math.sin(p.y * 17), 0.62, 0.8)));
    pad.position.set(side * 0.27, -0.16, 0.8);
    pad.rotation.z = side * -0.22;
    pad.scale.set(0.35, 0.27, 0.28);
  }
  const bristles = new Pile();
  for (let i = 0; i < 54; i++) {
    const side = i % 2 ? 1 : -1;
    const [u, v] = [kit.rng(), kit.rng()];
    const from = at(side * (0.14 + u * 0.42), -0.02 - v * 0.3, 1.04 - u * 0.2);
    const long = 0.24 + kit.rng() * 0.34;
    cord(bristles, [from, from.clone().add(at(side * long * (0.3 + u * 0.5), -long * 0.25, long * 0.3)), from.clone().add(at(side * long * (0.45 + u * 0.6), -long * 0.85, long * 0.3))], 0.009, "#6e664f", 8);
  }
  kit.mesh(bristles, kit.gloss, head);

  // Tusks: one whole, one snapped and capped in brass.
  const ivory = new Pile();
  const iron = new Pile();
  for (const side of [1, -1]) {
    const whole = side > 0;
    const curve = (t: number) => at(side * (0.3 + t * 0.12 - t * t * 0.04), -0.34 - t * 1.05, 0.86 + Math.sin(t * 2) * 0.16);
    const end = whole ? 12 : 6;
    for (let i = 0; i < end; i++) strut(ivory, curve(i / 12), curve((i + 1.15) / 12), 0.105 * (1 - i / 13.5), i > 8 ? "#5e5238" : IVORY, 0.105 * (1 - (i + 1) / 13.5));
    if (!whole) {
      const cap = curve(0.53);
      iron.add(tube(0.9, 16), BRASS, { at: [cap.x, cap.y, cap.z], size: [0.09, 0.13, 0.09] }).add(ball(14, 10), BRASS, { at: [cap.x, cap.y - 0.07, cap.z], size: 0.083 });
    }
  }
  kit.mesh(ivory, kit.gloss, head).castShadow = true;
  ooze(kit, head, [1, -1].flatMap((side) => [0.33, 0.4, 0.48].map((x): [number, number, number] => [side * x, 0.14, 0.76])), 0.45);

  // Small glass eyes. Something else switches on behind them.
  const eyes = [1, -1].map((side) => {
    const eye = new THREE.Group();
    eye.position.set(side * 0.4, 0.25, 0.64);
    head.add(eye);
    kit.mesh(new Pile().add(ball(24, 16), "#050404", { size: 0.12 }), kit.gloss, eye);
    iron.add(ring(0.13), DARK_STEEL, { at: [side * 0.4, 0.25, 0.67], size: 0.165 });
    const on = kit.lit(new Pile().add(ring(0.1), "#7dffd0", { at: [0, 0, 0.11], size: 0.05 }).add(ball(10, 8), "#f4fff9", { at: [0, 0, 0.12], size: 0.014 }), eye);
    // Only one lid is left.
    const lid = side > 0 ? null : kit.shell(new THREE.SphereGeometry(0.175, 26, 12, 0, Math.PI * 2, 0, 1.35), "#3f535d", head);
    lid?.position.copy(eye.position);
    return { on, lid, side };
  });
  kit.mesh(iron, kit.metal, head);

  // ---- the body ----
  kit.shell(
    sculpt(new THREE.SphereGeometry(1, 64, 52), (p) => p.set(p.x * (0.56 - p.y * 0.08), p.y * 0.56 + 1.0, p.z * 0.46 + (p.z > 0 ? 0.05 * (1 - p.y * p.y) : 0)).multiplyScalar(1 + wobble(p.x, p.y, p.z) * 0.01)),
    SLATE,
    root,
    (p, c) => {
      c.lerp(PALE, near(Math.hypot(p.x * 1.3, p.y - 0.92), 0.26, 0.36) * smoothstep(p.z, 0.1, 0.3) * 0.75);
      const sash = Math.abs(p.y - 1.06 + p.x * 0.75);
      if (sash < 0.085 && p.z > -0.1) c.set(sash < 0.03 ? "#4d1f30" : "#7a5c20");
    },
    [[0.16, 0.86, 0.46, 0.26], [-0.34, 1.2, 0.3, 0.16]]
  );
  const frame = new Pile();
  spine(frame, at(0, 1.3, 0.05), at(0, 1.66, 0.3), 0.1, 6);
  for (let i = 0; i < 4; i++) frame.add(tube(1, 14), BRASS, { at: [-0.2 + i * 0.13, 1.25 - i * 0.1, 0.43 + Math.sin(i) * 0.02], turn: [1.45, 0, 0], size: [0.032, 0.03, 0.032] }); // sash buttons
  kit.mesh(frame, kit.metal, root);
  buildLegs(kit, root, { color: "#465a65", x: 0.25, top: 0.58, r: 0.17, foot: "#36464f" });

  // The sousaphone: a coil round him, and a bell over his shoulder.
  const horn = new Pile();
  const coil = (t: number) => at(Math.cos(t * 6.9 + 2.2) * (0.66 - t * 0.02), 1.02 + Math.sin(t * 6.9 + 2.2) * 0.58, 0.16 + Math.sin(t * 6.9 + 0.6) * 0.3);
  horn.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 22 }, (_, i) => coil(i / 21))), 90, 0.062, 12), "#7d5f2c");
  cord(horn, [coil(0), at(-0.62, 1.75, -0.2), at(-0.5, 2.1, -0.42), at(-0.34, 2.2, -0.4)], 0.085, "#7d5f2c", 24);
  const flare = Array.from({ length: 20 }, (_, i) => new THREE.Vector2(0.085 + 0.44 * (i / 19) ** 3.4, (i / 19) * 0.52));
  const lathe = (back: boolean) => new THREE.LatheGeometry(back ? [...flare].reverse() : flare, 48);
  for (const back of [true, false]) horn.add(lathe(back), back ? "#7d5f2c" : "#3f2c12", { at: [-0.34, 2.2, -0.4], turn: [1.42, 0, -0.14], size: back ? 1 : 0.99 });
  horn.add(ring(0.03), "#8d6c33", { at: [-0.27, 2.27, 0.11], turn: [-0.15, 0.14, 0], size: [0.525, 0.525, 0.6] });
  for (let i = 0; i < 3; i++) horn.add(tube(1, 12), STEEL, { at: [0.52 - i * 0.02, 0.78 + i * 0.09, 0.44], turn: [1.3, 0, 0], size: [0.032, 0.12, 0.032] });
  horn.add(block(), SOOT, { at: [0.55, 0.87, 0.36], size: [0.07, 0.3, 0.08] });
  kit.mesh(horn, kit.metal, root).castShadow = true;

  const arms = [1, -1].map((side) => buildArm(kit, root, [side * 0.52, 1.28, 0.05], { color: SLATE, r: 0.14, upper: 0.36, fore: 0.34, finger: "#36464f" }));
  return {
    root,
    head,
    arms,
    stare: (level) => eyes.forEach(({ on }) => (on.material as THREE.MeshBasicMaterial).color.setScalar(level)),
    pose({ time, open, fury }) {
      jaw.rotation.x = open * 0.7;
      pads.scale.y = 1 + fury * 0.05 * Math.sin(time * 70);
      for (const { on, lid, side } of eyes) {
        on.scale.set(lerp(2.1, 1, fury), lerp(2.1, 1, fury), 1); // the ring tightens on you
        lid?.rotation.set(lerp(0.75, 0.3, fury), 0, side * lerp(-0.3, 0.4, fury));
      }
    },
  };
}
