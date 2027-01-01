// The plushies' heads, sewn together from simple shapes so there are no models
// or pictures to download. Each head is merged into a few meshes: the felt, the
// shiny eyes and nose, and the crossed-out eyes it gets when it's whacked.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Kind } from "./engine";

type Vec = [x: number, y: number, z: number];
type Look = { at?: Vec; turn?: Vec; size?: Vec | number };

// Collects coloured shapes, then merges them into one geometry.
class Pile {
  private parts: THREE.BufferGeometry[] = [];

  add(shape: THREE.BufferGeometry, color: string, { at = [0, 0, 0], turn = [0, 0, 0], size = 1 }: Look = {}) {
    const part = shape.index ? shape.toNonIndexed() : shape;
    const scale = typeof size === "number" ? new THREE.Vector3(size, size, size) : new THREE.Vector3(...size);
    part.applyMatrix4(
      new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), scale)
    );
    const { r, g, b } = new THREE.Color(color);
    const count = part.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
    part.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    this.parts.push(part);
    return this;
  }
  // The same shape on both sides of the face.
  pair(shape: () => THREE.BufferGeometry, color: string, { at = [0, 0, 0], turn = [0, 0, 0], size = 1 }: Look = {}) {
    this.add(shape(), color, { at, turn, size });
    return this.add(shape(), color, { at: [-at[0], at[1], at[2]], turn: [turn[0], -turn[1], -turn[2]], size });
  }
  merge() {
    const merged = mergeGeometries(this.parts);
    for (const part of this.parts) part.dispose();
    return merged;
  }
}

const ball = (w = 20, h = 14) => new THREE.SphereGeometry(1, w, h);
const cone = (sides = 14) => new THREE.ConeGeometry(1, 1, sides);
const tube = (top = 1, sides = 20) => new THREE.CylinderGeometry(top, 1, 1, sides);
const ring = (thickness: number, arc = Math.PI * 2) => new THREE.TorusGeometry(1, thickness, 8, 24, arc);

const BLACK = "#1b1820";

type Sewing = { felt: Pile; shiny: Pile; hurt: Pile };

// White thread down the middle of the head, over the top.
function seam({ felt }: Sewing, r: Vec, color: string) {
  for (let i = 0; i < 9; i++) {
    const a = 0.5 + i * 0.13;
    felt.add(new THREE.BoxGeometry(0.1, 0.018, 0.018), color, {
      at: [0, Math.sin(a) * r[1] * 1.005, Math.cos(a) * r[2] * 1.005],
      turn: [-a, 0, i % 2 ? 0.25 : -0.25],
    });
  }
}

// Plastic toy eyes, with the whacked version in the same spot.
function eyes({ felt, shiny, hurt }: Sewing, at: Vec, size: number, iris: string, opts: { lid?: string; white?: string; only?: 1 | -1 } = {}) {
  const [x, y, z] = at;
  for (const side of opts.only ? [opts.only] : [1, -1]) {
    shiny
      .add(ball(), opts.white ?? "#fbf7ee", { at: [side * x, y, z], size: [size, size * 1.1, size * 0.55] })
      .add(ball(), iris, { at: [side * x * 0.96, y, z + size * 0.34], size: [size * 0.62, size * 0.68, size * 0.3] })
      .add(ball(12, 8), BLACK, { at: [side * x * 0.94, y, z + size * 0.5], size: [size * 0.34, size * 0.38, size * 0.2] })
      .add(ball(8, 6), "#ffffff", { at: [side * x * 0.94 + size * 0.2, y + size * 0.28, z + size * 0.62], size: size * 0.13 });
    for (const lean of [0.785, -0.785]) {
      hurt.add(new THREE.BoxGeometry(size * 2, size * 0.42, size * 0.3), BLACK, { at: [side * x, y, z + size * 0.45], turn: [0, 0, lean] });
    }
    if (opts.lid) {
      felt.add(new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.3), opts.lid, {
        at: [side * x, y + size * 0.06, z - size * 0.02],
        turn: [0.2, 0, side * -0.3],
        size: [size * 1.16, size * 1.2, size * 0.8],
      });
    }
  }
}

function bow({ felt }: Sewing, color: string) {
  felt
    .pair(() => cone(10), color, { at: [0.2, -0.74, 0.42], turn: [0, 0, Math.PI / 2], size: [0.16, 0.34, 0.1] })
    .add(ball(10, 8), color, { at: [0, -0.74, 0.46], size: 0.09 });
}

function neck({ felt }: Sewing, color: string) {
  felt.add(tube(0.7), color, { at: [0, -0.85, 0], size: [0.62, 0.5, 0.5] });
}

function topHat({ felt }: Sewing, color: string, band: string, x = 0.06) {
  felt
    .add(tube(), color, { at: [x, 0.66, 0.04], turn: [0, 0, -0.1], size: [0.36, 0.05, 0.36] })
    .add(tube(1.05), color, { at: [x + 0.03, 0.87, 0.04], turn: [0, 0, -0.1], size: [0.22, 0.42, 0.22] })
    .add(tube(), band, { at: [x + 0.01, 0.73, 0.04], turn: [0, 0, -0.1], size: [0.235, 0.09, 0.235] });
}

// Freddy, and Golden Freddy, who is the same pattern in other felt.
function bear(s: Sewing, c: { fur: string; light: string; iris: string; white?: string; hat: string; band: string; thread: string }) {
  const { felt, shiny } = s;
  neck(s, c.fur);
  felt
    .add(ball(28, 20), c.fur, { size: [0.68, 0.62, 0.6] })
    .pair(() => ball(), c.fur, { at: [0.55, 0.46, 0], size: [0.2, 0.2, 0.13] })
    .pair(() => ball(), c.light, { at: [0.56, 0.46, 0.07], size: [0.12, 0.12, 0.09] })
    .pair(() => ball(), c.light, { at: [0.17, -0.16, 0.5], size: [0.25, 0.2, 0.2] })
    .add(ball(), c.light, { at: [0, -0.36, 0.44], size: [0.28, 0.13, 0.18] })
    .pair(() => new THREE.CapsuleGeometry(0.035, 0.18, 4, 8), BLACK, { at: [0.24, 0.35, 0.49], turn: [-0.3, 0, 1.75] });
  for (const [x, y] of [[0.2, -0.1], [0.28, -0.17], [0.19, -0.22]]) {
    felt.pair(() => ball(6, 4), BLACK, { at: [x, y, 0.69 - (x - 0.17) * 0.35], size: 0.017 });
  }
  shiny.add(ball(), BLACK, { at: [0, -0.02, 0.68], size: [0.12, 0.085, 0.08] });
  eyes(s, [0.24, 0.14, 0.48], 0.135, c.iris, { lid: c.fur, white: c.white });
  topHat(s, c.hat, c.band);
  seam(s, [0.68, 0.62, 0.6], c.thread);
  bow(s, c.hat);
}

// Bonnie, and Springtrap, who has seen better days.
function rabbit(s: Sewing, c: { fur: string; light: string; iris: string; white?: string; thread: string; torn?: boolean }) {
  const { felt, shiny } = s;
  neck(s, c.fur);
  felt
    .add(ball(28, 20), c.fur, { size: [0.64, 0.6, 0.58] })
    .pair(() => ball(), c.light, { at: [0.17, -0.18, 0.47], size: [0.25, 0.21, 0.2] })
    .add(ball(), c.light, { at: [0, -0.38, 0.42], size: [0.26, 0.12, 0.17] });
  for (const side of [1, -1]) {
    const torn = c.torn && side === 1;
    felt
      .add(ball(), c.fur, { at: [side * 0.27, 0.74, 0], turn: [0, 0, side * -0.12], size: [0.14, torn ? 0.2 : 0.3, 0.09] })
      .add(ball(), c.light, { at: [side * 0.27, 0.74, 0.05], turn: [0, 0, side * -0.12], size: [0.08, torn ? 0.14 : 0.22, 0.06] });
    if (torn) continue;
    // The top half flops forward.
    felt
      .add(ball(), c.fur, { at: [side * 0.36, 1.06, 0.1], turn: [0.7, 0, side * -0.35], size: [0.13, 0.25, 0.08] })
      .add(ball(), c.light, { at: [side * 0.365, 1.06, 0.15], turn: [0.7, 0, side * -0.35], size: [0.075, 0.17, 0.05] });
  }
  shiny.add(ball(), c.torn ? "#3a3a20" : "#2a2342", { at: [0, -0.06, 0.65], size: [0.09, 0.065, 0.06] });
  eyes(s, [0.23, 0.13, 0.46], 0.14, c.iris, { lid: c.fur, white: c.white });
  seam(s, [0.64, 0.6, 0.58], c.thread);
  if (!c.torn) {
    bow(s, "#c22a2e");
    felt.add(new THREE.BoxGeometry(0.34, 0.12, 0.06), "#fbf7ee", { at: [0, -0.34, 0.58], turn: [0.25, 0, 0] });
    return;
  }
  // Holes, patches and big stitches.
  felt
    .add(ball(12, 8), "#3b3a1c", { at: [0.4, -0.12, 0.4], size: [0.12, 0.09, 0.05] })
    .add(ball(12, 8), "#3b3a1c", { at: [-0.34, 0.38, 0.34], turn: [0, 0, 0.5], size: [0.15, 0.07, 0.06] })
    .add(new THREE.BoxGeometry(0.24, 0.2, 0.04), "#7f7a3a", { at: [-0.45, -0.1, 0.38], turn: [0, -0.8, 0.2] });
  for (let i = 0; i < 6; i++) {
    felt.add(new THREE.BoxGeometry(0.02, 0.13, 0.02), BLACK, { at: [-0.25 + i * 0.1, -0.32, 0.6 - Math.abs(i - 2.5) * 0.02], turn: [0.3, 0, 0.1] });
  }
}

function chica(s: Sewing) {
  const { felt } = s;
  const fur = "#f4c81f";
  neck(s, fur);
  felt
    .add(ball(28, 20), fur, { size: [0.64, 0.64, 0.58] })
    // The beak, a top half and a bottom half.
    .add(cone(18), "#ef7d1a", { at: [0, -0.1, 0.7], turn: [Math.PI / 2 + 0.12, 0, 0], size: [0.27, 0.42, 0.13] })
    .add(cone(18), "#d9650f", { at: [0, -0.25, 0.62], turn: [Math.PI / 2 + 0.3, 0, 0], size: [0.22, 0.32, 0.08] })
    // Three feathers on top.
    .add(ball(12, 8), fur, { at: [0, 0.77, 0.02], size: [0.07, 0.2, 0.06] })
    .pair(() => ball(12, 8), fur, { at: [0.13, 0.73, 0.02], turn: [0, 0, -0.6], size: [0.06, 0.17, 0.05] })
    .pair(() => new THREE.CapsuleGeometry(0.03, 0.15, 4, 8), BLACK, { at: [0.24, 0.4, 0.45], turn: [-0.3, 0, 1.8] });
  eyes(s, [0.23, 0.17, 0.46], 0.145, "#a3348f", { lid: fur });
  seam(s, [0.64, 0.64, 0.58], "#a9851a");
}

function foxy(s: Sewing) {
  const { felt, shiny, hurt } = s;
  const fur = "#b8321f";
  const light = "#e6b98a";
  neck(s, fur);
  felt
    .add(ball(28, 20), fur, { size: [0.62, 0.58, 0.58] })
    .pair(() => cone(), fur, { at: [0.38, 0.66, 0], turn: [0, 0, -0.32], size: [0.19, 0.46, 0.11] })
    .pair(() => cone(), light, { at: [0.385, 0.64, 0.055], turn: [0, 0, -0.32], size: [0.11, 0.32, 0.08] })
    // A long snout, open at the jaw.
    .add(ball(), light, { at: [0, -0.1, 0.62], size: [0.2, 0.15, 0.36] })
    .add(ball(), light, { at: [0, -0.33, 0.5], turn: [0.25, 0, 0], size: [0.17, 0.08, 0.28] })
    .pair(() => ball(), light, { at: [0.28, -0.16, 0.42], size: [0.2, 0.16, 0.14] })
    // A tuft of hair.
    .add(cone(8), fur, { at: [0.02, 0.66, 0.1], turn: [0.5, 0, 0.15], size: [0.1, 0.26, 0.07] })
    // The eyepatch and its strap.
    .add(ring(0.045), BLACK, { at: [0, 0.16, 0], turn: [1.45, 0.32, 0], size: [0.615, 0.6, 0.5] })
    .add(ball(), BLACK, { at: [0.235, 0.14, 0.5], turn: [0, 0.25, 0], size: [0.16, 0.17, 0.07] });
  shiny
    .add(ball(), BLACK, { at: [0, -0.03, 0.96], size: [0.075, 0.06, 0.055] })
    .pair(() => cone(8), "#fbf7ee", { at: [0.1, -0.24, 0.72], turn: [Math.PI, 0, 0], size: [0.03, 0.09, 0.03] })
    .add(cone(8), "#f0b429", { at: [0.04, -0.24, 0.8], turn: [Math.PI, 0, 0], size: [0.03, 0.09, 0.03] });
  eyes(s, [0.23, 0.14, 0.46], 0.14, "#e0a61c", { lid: fur, only: -1 });
  hurt.add(ball(4, 3), BLACK, { at: [0.235, 0.14, 0.5], size: 0.02 });
  seam(s, [0.62, 0.58, 0.58], "#5f130b");
}

function balloonBoy(s: Sewing) {
  const { felt, shiny } = s;
  const skin = "#f0b98a";
  felt
    .add(tube(0.75), "#cf2f34", { at: [0, -0.85, 0], size: [0.6, 0.5, 0.5] })
    .add(ball(28, 20), skin, { size: [0.66, 0.6, 0.58] })
    .pair(() => ball(12, 10), skin, { at: [0.64, -0.02, 0], size: [0.12, 0.15, 0.09] })
    .pair(() => ball(12, 10), "#e5806b", { at: [0.38, -0.14, 0.42], size: [0.12, 0.09, 0.06] })
    .pair(() => ball(12, 10), "#5d3418", { at: [0.52, 0.2, 0.06], size: [0.16, 0.24, 0.34] })
    .add(ring(0.09, Math.PI), "#8c2a24", { at: [0, -0.2, 0.53], turn: [0.2, 0, Math.PI], size: [0.2, 0.15, 0.3] });
  // The striped propeller hat.
  for (let i = 0; i < 10; i++) {
    felt.add(new THREE.SphereGeometry(1, 4, 10, (i * Math.PI) / 5, Math.PI / 5, 0, Math.PI / 2), i % 2 ? "#2f56b8" : "#cf2f34", {
      at: [0, 0.24, 0],
      size: [0.66, 0.52, 0.62],
    });
  }
  felt
    .add(ring(0.07), "#2f56b8", { at: [0, 0.25, 0], turn: [Math.PI / 2, 0, 0], size: [0.64, 0.6, 0.6] })
    .add(tube(), "#f0c02c", { at: [0, 0.82, 0], size: [0.03, 0.16, 0.03] })
    .pair(() => ball(10, 8), "#f0c02c", { at: [0.17, 0.9, 0], turn: [0.5, 0, 0], size: [0.18, 0.02, 0.07] });
  shiny.add(cone(3), "#e07a2c", { at: [0, -0.02, 0.61], turn: [0, 0, 0], size: [0.1, 0.14, 0.06] });
  eyes(s, [0.22, 0.08, 0.49], 0.135, "#2f7fd6");
}

const SEW: Record<Kind, (s: Sewing) => void> = {
  freddy: (s) => bear(s, { fur: "#7a4522", light: "#b98a58", iris: "#3f8fd8", hat: BLACK, band: "#4a4450", thread: "#3a1d0b" }),
  golden: (s) => bear(s, { fur: "#e9b52c", light: "#ffe08a", iris: "#1b1820", white: "#1b1820", hat: "#2b2350", band: "#4b3f86", thread: "#8f6a10" }),
  bonnie: (s) => rabbit(s, { fur: "#5b4f9e", light: "#a79fdc", iris: "#d02c50", thread: "#2c2560" }),
  springtrap: (s) => rabbit(s, { fur: "#a39a45", light: "#c4bb6c", iris: "#8b939c", white: "#d9d5bd", thread: "#4b4719", torn: true }),
  chica,
  foxy,
  bb: balloonBoy,
};

// A weave, used as a bump so the felt isn't smooth like plastic.
function feltBump() {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 2600; i++) {
    const shade = Math.random() < 0.5 ? 40 : 215;
    ctx.strokeStyle = `rgba(${shade},${shade},${shade},0.35)`;
    const [x, y, a] = [Math.random() * size, Math.random() * size, Math.random() * Math.PI];
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 2);
  return texture;
}

// Felt catches light at its edges, where the fuzz stands up.
function feltMaterial() {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, bumpMap: feltBump(), bumpScale: 2.2 });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
       totalEmissiveRadiance += (diffuseColor.rgb * 0.75 + 0.05) * pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 2.6);`
    );
  };
  return material;
}

export type PlushHead = { group: THREE.Group; eyes: THREE.Mesh; hurt: THREE.Mesh };

export function createPlushFactory() {
  const felt = feltMaterial();
  const shiny = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.18, metalness: 0.05 });
  const patterns = new Map<Kind, Record<keyof Sewing, THREE.BufferGeometry>>();

  // Heads of one kind share their shapes, so only the first costs anything.
  function make(kind: Kind): PlushHead {
    let pattern = patterns.get(kind);
    if (!pattern) {
      const sewing = { felt: new Pile(), shiny: new Pile(), hurt: new Pile() };
      SEW[kind](sewing);
      pattern = { felt: sewing.felt.merge(), shiny: sewing.shiny.merge(), hurt: sewing.hurt.merge() };
      patterns.set(kind, pattern);
    }
    const body = new THREE.Mesh(pattern.felt, felt);
    const eyeMesh = new THREE.Mesh(pattern.shiny, shiny);
    const hurt = new THREE.Mesh(pattern.hurt, felt);
    body.castShadow = true;
    body.receiveShadow = true;
    hurt.visible = false;
    const group = new THREE.Group().add(body, eyeMesh, hurt);
    return { group, eyes: eyeMesh, hurt };
  }

  function dispose() {
    for (const pattern of patterns.values()) for (const geometry of Object.values(pattern)) geometry.dispose();
    felt.bumpMap?.dispose();
    felt.dispose();
    shiny.dispose();
  }

  return { make, dispose };
}
