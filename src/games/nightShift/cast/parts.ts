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
  pile.add(new THREE.CylinderGeometry(end, r, along.length(), 9), color, { at: [middle.x, middle.y, middle.z], turn: [turn.x, turn.y, turn.z] });
}

// A wire, hose or thread through some points.
export function cord(pile: Pile, points: THREE.Vector3[], r: number, color: string, steps = 14) {
  pile.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), steps, r, 5), color);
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

// Soft blotches, for the dirt and the ragged edges of holes. Tiles.
function blotches() {
  const size = 128;
  const rng = seeded(5);
  const data = new Uint8Array(size * size * 4);
  const layers = [4, 8, 16, 32].map((cells) => ({ cells, grid: Array.from({ length: cells * cells }, rng) }));
  for (let i = 0; i < size * size; i++) {
    let sum = 0;
    layers.forEach(({ cells, grid }, layer) => {
      const [x, y] = [((i % size) / size) * cells, (Math.floor(i / size) / size) * cells];
      const [x0, y0] = [Math.floor(x), Math.floor(y)];
      const [u, v] = [smoothstep(x - x0, 0, 1), smoothstep(y - y0, 0, 1)];
      const g = (a: number, b: number) => grid[((y0 + b) % cells) * cells + ((x0 + a) % cells)];
      sum += ((g(0, 0) * (1 - u) + g(1, 0) * u) * (1 - v) + (g(0, 1) * (1 - u) + g(1, 1) * u) * v) * 0.5 ** layer;
    });
    data.fill(Math.min(255, (sum / 1.875) * 255), i * 4, i * 4 + 4);
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

// Felt that's been left in the damp: streaks, stains, and holes with charred
// edges wherever a shell's `rip` runs high. Worked out per pixel, so the shapes
// themselves can stay simple.
function rot(material: THREE.MeshLambertMaterial, noise: THREE.Texture) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.blotches = { value: noise };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float rip;\nvarying float vRip;\nvarying vec3 vSpot;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRip = rip;\nvSpot = position * length(modelMatrix[0].xyz);");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D blotches;\nvarying float vRip;\nvarying vec3 vSpot;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float stain = texture2D(blotches, vSpot.xy * 1.9 + vSpot.z * 0.7).r;
        float streak = texture2D(blotches, vec2(vSpot.x * 4.0 + vSpot.z * 3.0, vSpot.y * 0.55)).r;
        float hole = vRip + (texture2D(blotches, vSpot.xy * 5.0 + vSpot.z * 2.0).r - 0.5) * 0.9 * step(0.001, vRip);
        if (hole > 0.5) discard;
        diffuseColor.rgb *= 1.0 - 0.62 * smoothstep(0.46, 0.66, streak);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.035, 0.028, 0.02), 0.8 * smoothstep(0.53, 0.68, stain));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.006, 0.004), smoothstep(0.12, 0.42, hole));`
      );
  };
  return material;
}

export type Paint = (p: THREE.Vector3, color: THREE.Color) => void;
export type Rip = [x: number, y: number, z: number, r: number];
export type Kit = ReturnType<typeof createKit>;

export function createKit() {
  const bumps = fibres();
  const noise = blotches();
  const felt = rot(new THREE.MeshLambertMaterial({ vertexColors: true, bumpMap: bumps, bumpScale: 1.1 }), noise);
  const sheet = rot(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), noise);
  const gloss = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, metalness: 0.05 });
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.6 });
  const rng: Rng = seeded(77);

  function place(shape: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Object3D) {
    const made = new THREE.Mesh(shape, material);
    made.castShadow = material === felt || material === sheet; // wires and rivets aren't worth the time
    made.receiveShadow = true;
    made.frustumCulled = false;
    parent.add(made);
    return made;
  }
  return {
    felt,
    sheet, // felt you can see both sides of
    gloss,
    metal,
    rng,
    place,
    mesh: (pile: Pile, material: THREE.Material, parent: THREE.Object3D) => place(pile.merge(), material, parent),
    // One felt shell, painted point by point, with holes torn in it.
    shell(shape: THREE.BufferGeometry, base: string, parent: THREE.Object3D, paint?: Paint, rips: Rip[] = []) {
      const { position } = shape.attributes;
      const colors = new Float32Array(position.count * 3);
      const torn = new Float32Array(position.count);
      const p = new THREE.Vector3();
      const c = new THREE.Color();
      const plain = new THREE.Color(base);
      for (let i = 0; i < position.count; i++) {
        p.fromBufferAttribute(position, i);
        paint?.(p, c.copy(plain));
        if (!paint) c.copy(plain);
        c.multiplyScalar(1 - 0.38 * Math.abs(wobble(p.x * 0.9, p.y * 0.7, p.z * 0.8)));
        colors.set([c.r, c.g, c.b], i * 3);
        for (const [x, y, z, r] of rips) torn[i] = Math.max(torn[i], 1 - Math.hypot(p.x - x, p.y - y, p.z - z) / r);
      }
      shape.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      shape.setAttribute("rip", new THREE.BufferAttribute(torn, 1));
      return place(shape, felt, parent);
    },
    // Something that lights itself, with a colour of its own to change.
    lit(pile: Pile, parent: THREE.Object3D, color = "#ffffff") {
      const made = new THREE.Mesh(pile.merge(), new THREE.MeshBasicMaterial({ vertexColors: true, color, toneMapped: false }));
      made.frustumCulled = false;
      parent.add(made);
      return made;
    },
    dispose: () => [felt, sheet, gloss, metal, bumps, noise].forEach((thing) => thing.dispose()),
  };
}

// What shows through the holes: a steel skull, its plates and its wiring.
export function innerSkull(kit: Kit, head: THREE.Object3D, [x, y, z]: Vec, size: Vec) {
  const pile = new Pile().add(ball(20, 14), "#25272b", { at: [x, y, z], size });
  for (let i = 0; i < 7; i++) pile.add(ring(0.05, Math.PI), i % 2 ? STEEL : "#5d3222", { at: [x, y + size[1] * (-0.75 + i * 0.25), z], turn: [Math.PI / 2, 0, 0], size: [size[0] * 1.04 * Math.cos((-0.75 + i * 0.25) * 1.1), size[2] * 1.06 * Math.cos((-0.75 + i * 0.25) * 1.1), size[1]] });
  for (let i = 0; i < 16; i++) {
    const [a, b] = [(kit.rng() - 0.5) * 2.6, (kit.rng() - 0.5) * 2];
    const on = (u: number, v: number) => at(x + Math.sin(u) * Math.cos(v) * size[0] * 1.07, y + Math.sin(v) * size[1] * 1.07, z + Math.cos(u) * Math.cos(v) * size[2] * 1.07);
    cord(pile, [on(a, b), on(a + 0.25, b - 0.3), on(a + (kit.rng() - 0.5) * 0.8, b - 0.7)], 0.014 + kit.rng() * 0.016, ["#5a120e", "#15161a", "#6d5219", "#1c3a44"][i % 4], 8);
  }
  const made = kit.mesh(pile, kit.metal, head);
  made.receiveShadow = false; // the holes don't show in the shell's shadow
  return made;
}

// Black oil, hanging in strings and still running.
export function ooze(kit: Kit, parent: THREE.Object3D, from: Vec[], long: number) {
  const pile = new Pile();
  for (const [x, y, z] of from) {
    const l = long * (0.35 + kit.rng() * 0.9);
    pile.add(new THREE.CylinderGeometry(0.02, 0.006, l, 6), "#0a0504", { at: [x, y - l / 2, z] }).add(ball(8, 6), "#0a0504", { at: [x, y - l, z], size: [0.016, 0.03, 0.016] });
  }
  return kit.mesh(pile, kit.gloss, parent);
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
      const size = long * (0.7 + kit.rng() * 0.75);
      pile.add(blunt ? new THREE.CylinderGeometry(up > 0 ? 0.6 : 1, up > 0 ? 1 : 0.6, 1, 6) : cone(8), ["#8f8a78", "#6d6350", "#9a9482", "#5a4e3c"][Math.floor(kit.rng() * 4)], {
        at: [x, y + (up * size) / 2, z],
        turn: [up < 0 && !blunt ? Math.PI : 0, 0, (kit.rng() - 0.5) * 0.34],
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
  ooze(kit, head, Array.from({ length: 11 }, (_, i): Vec => [spot(i * (teeth / 11), 1)[0], top - 0.06, spot(i * (teeth / 11), 1)[1]]), long * 2.6);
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
  const plump = (long: number, fat: number) => sculpt(new THREE.SphereGeometry(1, 20, 14), (p) => p.set(p.x * fat, p.y * long * 0.43 - long * 0.47, p.z * fat).multiplyScalar(1 + wobble(p.x * 3, p.y * 3, p.z * 3) * 0.02));
  kit.shell(plump(upper, r), color, shoulder);
  kit.shell(plump(fore, r * 0.92), color, elbow, undefined, [[0, -fore * 0.55, r * 0.9, r * 1.5]]);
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
    strut(tips, knuckle, knuckle.clone().add(at(Math.sin(lean) * r * 0.9, -Math.cos(lean) * r * 1.5, r * 0.75)), r * 0.17, "#77756e", r * 0.015);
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
  // How bright the eyes are, 0 to 1. Lady Wick's left one can differ.
  stare: (level: number, left?: number) => void;
};
export { Pile, ball, block, cone, ring, tube, type Vec };
