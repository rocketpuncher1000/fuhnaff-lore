// What the animatronics are made of: felt shells over a steel frame, sculpted
// and painted in code, so there are no models to download.
import * as THREE from "three";
import { Pile, ball, block, cone, ring, tube, type Vec } from "../../three/pile";
import { seeded, type Rng } from "../../random";

export const STEEL = "#8b8f96";
export const DARK_STEEL = "#43464c";
export const BRASS = "#a87c32";
export const SOOT = "#0b0a0c";

const { smoothstep } = THREE.MathUtils;
export const at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const near = (d: number, from: number, to: number) => 1 - smoothstep(d, from, to);
export const wobble = (x: number, y: number, z: number) =>
  Math.sin(x * 7.1 + y * 3.3) * Math.sin(y * 8.7 - z * 4.1) + 0.5 * Math.sin(z * 17 + x * 13) * Math.sin(y * 19 + x * 5);

// Pushes a shape's points about, then works out how light falls on it again.
export function sculpt(shape: THREE.BufferGeometry, move: (p: THREE.Vector3) => void) {
  const { position } = shape.attributes;
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    move(p);
    position.setXYZ(i, p.x, p.y, p.z);
  }
  shape.computeVertexNormals();
  return shape;
}

// A bar between two points.
export function strut(pile: Pile, from: THREE.Vector3, to: THREE.Vector3, r: number, color: string, end = r) {
  const along = to.clone().sub(from);
  const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(at(0, 1, 0), along.clone().normalize()));
  const middle = from.clone().add(to).multiplyScalar(0.5);
  pile.add(new THREE.CylinderGeometry(end, r, along.length(), 12), color, { at: [middle.x, middle.y, middle.z], turn: [turn.x, turn.y, turn.z] });
}

// A wire, hose or thread through some points.
export function cord(pile: Pile, points: THREE.Vector3[], r: number, color: string, steps = 14) {
  pile.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), steps, r, 7), color);
}

// Short fibres lying every way, for the felt's bumps.
function fibres() {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const rng = seeded(31);
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 15000; i++) {
    const [x, y, a] = [rng() * size, rng() * size, rng() * Math.PI];
    ctx.strokeStyle = rng() < 0.5 ? `rgba(30,30,30,${0.2 + rng() * 0.35})` : `rgba(230,230,230,${0.15 + rng() * 0.35})`;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 3);
  texture.anisotropy = 4;
  return texture;
}

export type Paint = (p: THREE.Vector3, color: THREE.Color) => void;
export type Kit = ReturnType<typeof createKit>;

export function createKit() {
  const bumps = fibres();
  const felt = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 1, bumpMap: bumps, bumpScale: 0.9, sheen: 0.4, sheenRoughness: 0.6, sheenColor: new THREE.Color("#9a938a") });
  const gloss = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, metalness: 0.05 });
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.6 });
  const rng: Rng = seeded(77);

  function place(shape: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Object3D) {
    const made = new THREE.Mesh(shape, material);
    made.castShadow = made.receiveShadow = true;
    made.frustumCulled = false;
    parent.add(made);
    return made;
  }
  return {
    felt,
    gloss,
    metal,
    rng,
    place,
    mesh: (pile: Pile, material: THREE.Material, parent: THREE.Object3D) => place(pile.merge(), material, parent),
    // One felt shell, painted point by point and grubby in the hollows.
    shell(shape: THREE.BufferGeometry, base: string, parent: THREE.Object3D, paint?: Paint) {
      const { position } = shape.attributes;
      const colors = new Float32Array(position.count * 3);
      const p = new THREE.Vector3();
      const c = new THREE.Color();
      for (let i = 0; i < position.count; i++) {
        p.fromBufferAttribute(position, i);
        c.set(base);
        paint?.(p, c);
        const grime = Math.abs(wobble(p.x * 0.9, p.y * 0.7, p.z * 0.8));
        c.multiplyScalar(1 - 0.38 * grime - 0.3 * smoothstep(wobble(p.x * 0.45 + 4, p.y * 0.3, p.z * 0.4), 0.3, 0.9));
        colors.set([c.r, c.g, c.b], i * 3);
      }
      shape.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      return place(shape, felt, parent);
    },
    // Something that lights itself, with a colour of its own to change.
    lit(pile: Pile, parent: THREE.Object3D, color = "#ffffff") {
      const made = new THREE.Mesh(pile.merge(), new THREE.MeshBasicMaterial({ vertexColors: true, color, toneMapped: false }));
      made.frustumCulled = false;
      parent.add(made);
      return made;
    },
    dispose: () => [felt, gloss, metal, bumps].forEach((thing) => thing.dispose()),
  };
}

// The frame's jaws, inside the shell's: rails, hinges and two rows of teeth.
type Mouth = { wide: number; deep: number; from: number; top: number; teeth: number; long: number; blunt?: boolean };
export function endoMouth(kit: Kit, head: THREE.Object3D, jaw: THREE.Object3D, { wide, deep, from, top, teeth, long, blunt }: Mouth) {
  const upper = new Pile();
  const lower = new Pile();
  const inside = new Pile();
  const spot = (i: number, r: number) => {
    const a = (i / (teeth - 1) - 0.5) * 2.9;
    return [Math.sin(a) * wide * r, from + Math.cos(a) * deep * r] as const;
  };
  for (const [pile, y, up] of [[upper, top, -1], [lower, 0.02, 1]] as const) {
    for (let i = 0; i < teeth; i++) {
      const [x, z] = spot(i, 1);
      const size = long * (0.85 + kit.rng() * 0.3);
      pile.add(blunt ? new THREE.CylinderGeometry(up > 0 ? 0.6 : 1, up > 0 ? 1 : 0.6, 1, 6) : cone(8), i % 5 === 3 ? "#6c6e73" : "#b9bdc4", {
        at: [x, y + (up * size) / 2, z],
        turn: [up < 0 && !blunt ? Math.PI : 0, 0, (kit.rng() - 0.5) * 0.14],
        size: [(wide * 1.5) / teeth, size, (wide * 1.5) / teeth],
      });
    }
    cord(pile, Array.from({ length: 9 }, (_, i) => spot((i / 8) * (teeth - 1), 1)).map(([x, z]) => at(x, y - up * 0.015, z)), 0.035, DARK_STEEL, 30);
  }
  for (const side of [1, -1]) {
    strut(lower, at(side * wide * 1.15, 0.12, from - 0.25), at(side * wide * 0.98, -0.03, from + deep * 0.3), 0.045, STEEL);
    lower.add(tube(1, 16), BRASS, { at: [side * wide * 1.18, 0.12, from - 0.25], turn: [0, 0, Math.PI / 2], size: [0.09, 0.09, 0.09] });
  }
  for (let i = 0; i < 6; i++) inside.add(ring(0.16), i % 2 ? DARK_STEEL : "#1a1b1e", { at: [0, top - 0.16 - i * 0.05, from - 0.12 - i * 0.12], size: [wide * 0.72, wide * 0.72, 0.3] });
  inside.add(ball(18, 10), "#150707", { at: [0, top + 0.02, from + deep * 0.35], size: [wide * 0.95, 0.03, deep * 0.72] });
  kit.mesh(upper, kit.metal, head);
  kit.mesh(inside, kit.metal, head);
  return kit.mesh(lower, kit.metal, jaw);
}

// An arm hanging from the shoulder, its elbow and wrist showing the frame.
export type Arm = { shoulder: THREE.Group; elbow: THREE.Group; hand: THREE.Group };
export function buildArm(kit: Kit, parent: THREE.Object3D, shoulderAt: Vec, { color, r, upper, fore, finger }: { color: string; r: number; upper: number; fore: number; finger?: string }): Arm {
  const [shoulder, elbow, hand] = [new THREE.Group(), new THREE.Group(), new THREE.Group()];
  shoulder.position.set(...shoulderAt);
  elbow.position.y = -upper;
  hand.position.y = -fore;
  parent.add(shoulder);
  shoulder.add(elbow);
  elbow.add(hand);
  const plump = (long: number, fat: number) => sculpt(new THREE.SphereGeometry(1, 28, 20), (p) => p.set(p.x * fat, p.y * long * 0.43 - long * 0.47, p.z * fat).multiplyScalar(1 + wobble(p.x * 3, p.y * 3, p.z * 3) * 0.02));
  kit.shell(plump(upper, r), color, shoulder);
  kit.shell(plump(fore, r * 0.92), color, elbow);
  const bones = new Pile();
  bones.add(ball(14, 10), STEEL, { size: r * 0.5 });
  for (const x of [-0.3, 0.3]) strut(bones, at(x * r, 0.1, 0), at(x * r, -fore - 0.05, 0), r * 0.16, DARK_STEEL);
  kit.mesh(bones, kit.metal, elbow);
  const palm = new Pile();
  const tips = new Pile();
  palm.add(ball(18, 12), finger ?? color, { at: [0, -0.07, 0], size: [r * 0.85, r * 0.95, r * 0.5] });
  for (let i = 0; i < 4; i++) {
    const lean = i === 3 ? 1.1 : (i - 1) * 0.34;
    const knuckle = at(Math.sin(lean) * r * 1.3, -0.07 - Math.cos(lean) * r * 1.35, 0.02);
    strut(palm, at(Math.sin(lean) * r * 0.5, -0.07 - Math.cos(lean) * r * 0.5, 0), knuckle, r * 0.34, finger ?? color, r * 0.3);
    palm.add(ball(10, 8), finger ?? color, { at: [knuckle.x, knuckle.y, knuckle.z], size: r * 0.32 });
    strut(tips, knuckle, knuckle.clone().add(at(Math.sin(lean) * r * 0.45, -Math.cos(lean) * r * 0.6, r * 0.45)), r * 0.15, STEEL, r * 0.1);
  }
  kit.mesh(palm, kit.felt, hand);
  kit.mesh(tips, kit.metal, hand);
  return { shoulder, elbow, hand };
}

// A column of vertebrae with cables round it.
export function spine(pile: Pile, from: THREE.Vector3, to: THREE.Vector3, r: number, count = 6) {
  for (let i = 0; i < count; i++) {
    const p = from.clone().lerp(to, (i + 0.5) / count);
    pile.add(tube(0.85, 10), i % 2 ? DARK_STEEL : STEEL, { at: [p.x, p.y, p.z], size: [r, (from.distanceTo(to) / count) * 0.8, r] });
  }
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + 0.4;
    const out = at(Math.cos(a) * r * 1.35, 0, Math.sin(a) * r * 1.35);
    cord(pile, [from.clone().add(out), from.clone().lerp(to, 0.5).add(out.clone().multiplyScalar(1.25)), to.clone().add(out)], r * 0.16, ["#6e1712", "#20242b", "#8a6a1f", "#244a55"][i], 8);
  }
}

// Two stumpy legs with a knee's worth of frame between the shells.
export function buildLegs(kit: Kit, parent: THREE.Object3D, { color, x, top, r, foot }: { color: string; x: number; top: number; r: number; foot: string }) {
  const felt = new Pile();
  const bones = new Pile();
  for (const side of [1, -1]) {
    felt
      .add(ball(20, 14), color, { at: [side * x, top * 0.74, 0], size: [r, top * 0.25, r] })
      .add(ball(20, 14), color, { at: [side * x, top * 0.29, 0], size: [r * 0.9, top * 0.21, r * 0.9] })
      .add(ball(20, 12), foot, { at: [side * x, 0.07, r * 0.4], size: [r * 1.05, 0.09, r * 1.5] });
    strut(bones, at(side * x, top, 0), at(side * x, 0.05, 0), r * 0.3, DARK_STEEL);
  }
  kit.mesh(felt, kit.felt, parent);
  kit.mesh(bones, kit.metal, parent);
}

// What the scenes move. Angles are in radians; `open` and `fury` run 0 to 1.
export type Pose = { time: number; open: number; fury: number };
export type Actor = {
  root: THREE.Group; // stands on the floor, facing +z
  head: THREE.Group;
  arms: Arm[];
  pose: (now: Pose) => void;
  // Lady Wick's left eye (on the right as you see it) and her lantern, 0 to 1.
  lights?: (face: number, eye: number) => void;
};
export { Pile, ball, block, cone, ring, tube, type Vec };
