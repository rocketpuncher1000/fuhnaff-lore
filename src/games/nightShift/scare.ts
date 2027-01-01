// What the jumpscare animatronics share: sculpting, the stage and the lunge.
// Everything is made here, so there are no models to download.
import * as THREE from "three";
import { Pile, ball, type Vec } from "../three/pile";
import { isHandheld } from "../three/stage";
import { seeded, type Rng } from "../random";

export const SCARE_SECONDS = 1.75;
const ARRIVE = 0.13; // seconds from nothing to in your face
export const SOOT = "#15110f";
export const IRON = "#4b4a4d";
export const RUST = "#6a3a22";

const { smoothstep, lerp, clamp } = THREE.MathUtils;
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

// Something that ran down and set.
export function drip(pile: Pile, [x, y, z]: Vec, long: number, r: number, color: string) {
  pile.add(ball(10, 8), color, { at: [x, y, z], size: [r * 1.7, r * 2.6, r * 1.7] });
  pile.add(new THREE.CylinderGeometry(r * 1.25, r * 0.42, long, 9), color, { at: [x, y - long / 2, z] });
  pile.add(ball(10, 8), color, { at: [x, y - long, z], size: [r * 0.72, r * 1.3, r * 0.72] });
}

// A bar between two points.
export function strut(pile: Pile, from: THREE.Vector3, to: THREE.Vector3, r: number, color: string, end = r) {
  const along = to.clone().sub(from);
  const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.clone().normalize()));
  const middle = from.clone().add(to).multiplyScalar(0.5);
  pile.add(new THREE.CylinderGeometry(end, r, along.length(), 14), color, { at: [middle.x, middle.y, middle.z], turn: [turn.x, turn.y, turn.z] });
}

// A hanging wire or rope through some points.
export function cord(pile: Pile, points: THREE.Vector3[], r: number, color: string, steps = 14) {
  pile.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), steps, r, 6), color);
}

// Scorch marks and dirt, over the plain colours.
export function weather(shape: THREE.BufferGeometry, amount: number) {
  const { position, color } = shape.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const burnt = smoothstep(wobble(x * 0.5 + 3, y * 0.45, z * 0.4) + x * 0.5, 0.25, 0.95);
    const dirt = 1 - amount * (0.35 * Math.abs(wobble(x * 2.3, y * 1.6, z * 2.1)) + 0.72 * burnt);
    color.setXYZ(i, color.getX(i) * dirt, color.getY(i) * dirt * 0.97, color.getZ(i) * dirt * 0.92);
  }
  return shape;
}

function pits() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const rng = seeded(31);
  ctx.fillStyle = "#909090";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 900; i++) {
    const [x, y, r] = [rng() * size, rng() * size, 0.6 + rng() * 4];
    ctx.fillStyle = rng() < 0.65 ? `rgba(20,20,20,${0.15 + rng() * 0.4})` : "rgba(235,235,235,0.25)";
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (1 + rng() * 2), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Cracks.
  ctx.strokeStyle = "rgba(0,0,0,0.8)";
  for (let i = 0; i < 16; i++) {
    let [x, y] = [rng() * size, rng() * size];
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let j = 0; j < 9; j++) ctx.lineTo((x += (rng() - 0.5) * 26), (y += rng() * 17));
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 2);
  return texture;
}

export type Kit = {
  scene: THREE.Scene;
  skin: THREE.Material;
  metal: THREE.Material;
  bright: THREE.Material;
  rng: Rng;
  mesh: (pile: Pile, material: THREE.Material, parent: THREE.Object3D, dirt?: number) => THREE.Mesh;
};
// One moment of the scare. `here` is the seconds since it arrived, `rage` fades
// from 1 and `bite` snaps between 0 and 1.
export type Moment = { time: number; here: number; come: number; rage: number; bite: number; swallow: number; aspect: number; calm: boolean };
export type Animatronic = {
  body: THREE.Group;
  head: THREE.Group;
  glow: { color: string; at: Vec }; // the light it carries, on its head
  pose: (now: Moment) => void;
};

export function createScare(canvas: HTMLCanvasElement, build: (kit: Kit) => Animatronic, { calm }: { calm: boolean }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isHandheld() ? 1.5 : 2));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#020203");
  const camera = new THREE.PerspectiveCamera(46, 1, 0.05, 40);
  const bumps = pits();
  const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, bumpMap: bumps, bumpScale: 3.5 });
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.55 });
  const bright = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const mesh: Kit["mesh"] = (pile, material, parent, dirt = 0) => {
    const shape = pile.merge();
    const made = new THREE.Mesh(dirt ? weather(shape, dirt) : shape, material);
    made.frustumCulled = false;
    parent.add(made);
    return made;
  };
  const { body, head, glow, pose } = build({ scene, skin, metal, bright, rng: seeded(77), mesh });
  body.add(head);
  scene.add(body);

  scene.add(new THREE.HemisphereLight("#26343a", "#1a0806", 0.35));
  const key = new THREE.PointLight(glow.color, 0, 9);
  key.position.set(...glow.at);
  const gullet = new THREE.PointLight("#ff3a1e", 0, 4);
  gullet.position.set(0, -0.62, 0.35);
  head.add(key, gullet);
  const under = new THREE.SpotLight("#ffd7a0", 0, 14, 0.9, 0.7); // the player's torch
  const rim = new THREE.DirectionalLight("#8a1a10", 1.6);
  rim.position.set(-4, 2.5, -2.5);
  scene.add(under, under.target, rim);

  let near = 3.1;
  function resize(width: number, height: number) {
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = camera.aspect < 1 ? 58 : 46;
    near = camera.aspect < 1 ? 3.25 : 3.05;
    camera.updateProjectionMatrix();
  }

  function render(t: number) {
    const time = calm ? 0.6 : t;
    const come = clamp(time / ARRIVE, 0, 1) ** 1.6;
    const here = time - ARRIVE;
    const rage = here > 0 && !calm ? Math.exp(-here * 0.7) : 0;
    const swallow = calm ? 0 : smoothstep(time, SCARE_SECONDS - 0.36, SCARE_SECONDS - 0.05);
    const bite = here > 0 && !calm ? Math.max(0, Math.sin(here * 15)) ** 3 * (1 - swallow) : 0;
    body.position.set(0, lerp(-0.5, 0, come), lerp(-3.2, 0, come) + swallow * 1.35);
    pose({ time, here, come, rage, bite, swallow, aspect: camera.aspect, calm });

    const flicker = calm ? 1 : 0.86 + 0.14 * Math.sin(time * 23) * Math.sin(time * 31);
    key.intensity = 9 * flicker;
    gullet.intensity = 3.5 * flicker;
    under.intensity = (0.3 + come * 0.7) * 48 * flicker * (1 - swallow);
    under.position.set(1.9, -1.3, near + 0.4);
    under.target.position.set(0, 0.1, 0.3);
    // It hits the camera, which takes a while to settle.
    const hit = here > 0 && !calm ? Math.exp(-here * 9) : 0;
    camera.position.set(Math.sin(time * 67) * 0.035 * rage, -0.28 + Math.sin(time * 90) * 0.1 * hit, near + 0.4 - hit * 0.55);
    camera.lookAt(0, -0.24, 0);
    camera.rotateZ(Math.sin(time * 41) * 0.05 * rage);
    canvas.style.opacity = String(1 - smoothstep(t, SCARE_SECONDS - 0.14, SCARE_SECONDS));
    renderer.render(scene, camera);
  }

  function dispose() {
    scene.traverse((object) => object instanceof THREE.Mesh && object.geometry.dispose());
    for (const thing of [skin, metal, bright, bumps, renderer]) thing.dispose();
  }
  return { resize, render, dispose };
}
