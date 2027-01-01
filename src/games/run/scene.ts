// Run, Foxy, Run! in 3D: Foxy runs on the spot while the pizzeria's halls go by.
import * as THREE from "three";
import type { Phase } from "../arcade/useArcade";
import { canvasTexture, createBits, createStage } from "../three/stage";
import { Pile, ball, block, cone, ring, tube } from "../three/pile";
import { createPlushFactory } from "../whack/plush";
import { seeded } from "../random";
import { START_SPEED, type Game, type Kind, type Obstacle } from "./engine";

const LOOP = 16; // metres before the hall repeats
const RED = "#b8321f";
const BROWN = "#7c5a34";
const STEEL = "#9aa0a8";

// The halls change every 250 m: wall, trim, light.
const ROOMS = [
  ["#6b4a63", "#9c7a34", "#ffdca8"],
  ["#3f6468", "#a5603f", "#d3ecec"],
  ["#74433a", "#948546", "#ffd0a0"],
  ["#434c70", "#4a8c80", "#cfd4f4"],
  ["#555c3c", "#94703a", "#e4efbd"],
];
const ROOM_LENGTH = 250;

const limb = (r: number, length: number) => new THREE.CapsuleGeometry(r, length, 4, 10);

// ---- obstacles ----

function scrap(size: number) {
  const pile = new Pile();
  const wide = 0.5 + size * 0.17;
  pile
    .add(block(), "#4c4a52", { at: [0, 0.09, 0], turn: [0, 0.3, 0.05], size: [wide * 1.9, 0.14, 1.1] })
    .add(ring(0.28), "#a8763a", { at: [-wide * 0.5, 0.38, 0.2], turn: [0.3, 0.5, 0], size: 0.25 })
    .add(ring(0.25), STEEL, { at: [wide * 0.45, 0.3, -0.25], turn: [1.2, 0, 0.3], size: 0.24 })
    .add(tube(), STEEL, { at: [0.1, 0.3, 0.35], turn: [0, 0.4, 1.35], size: [0.06, wide * 1.7, 0.06] })
    .add(tube(), "#6b6f78", { at: [-0.1, 0.36, -0.3], turn: [0.3, 0, 1.1], size: [0.07, wide * 1.5, 0.07] })
    // An old endoskeleton head on top.
    .add(ball(), "#b9bec7", { at: [0.02, 0.5, 0.05], size: [0.24, 0.22, 0.23] })
    .add(block(), "#8d929b", { at: [0.02, 0.33, 0.12], size: [0.28, 0.09, 0.24] });
  for (const z of [-0.06, 0.16]) pile.add(ball(10, 8), "#ffd23e", { at: [-0.19, 0.53, z], size: 0.055 });
  return pile;
}
function pizzaBoxes(size: number) {
  const pile = new Pile();
  for (let i = 0; i < 3 + size * 2; i++) {
    const y = 0.09 + i * 0.18;
    const turn = ((i * 37) % 10) * 0.04 - 0.18;
    pile.add(block(), i % 2 ? "#e2c792" : "#d3b57c", { at: [0, y, 0], turn: [0, turn, 0], size: [0.98, 0.165, 1.05] });
    pile.add(block(), "#b8251d", { at: [0, y + 0.03, 0], turn: [0, turn, 0], size: [1, 0.05, 1.07] });
  }
  return pile;
}
function chairParts(pile: Pile, x: number, y: number, flip: 1 | -1, lean = 0) {
  for (const dx of [-0.24, 0.24]) for (const z of [-0.26, 0.26]) pile.add(tube(), STEEL, { at: [x + dx, y + flip * 0.28, z], size: [0.035, 0.56, 0.035] });
  pile
    .add(block(), "#c22a2e", { at: [x, y + flip * 0.6, 0], turn: [0, 0, lean], size: [0.6, 0.1, 0.64] })
    .add(block(), "#c22a2e", { at: [x + 0.27, y + flip * 1, 0], turn: [0, 0, lean - flip * 0.08], size: [0.09, 0.52, 0.62] });
}
function chair(size: number) {
  const pile = new Pile();
  if (size === 2) {
    chairParts(pile, -0.42, 0, 1);
    chairParts(pile, 0.42, 0, 1);
  } else chairParts(pile, 0, 0, 1);
  return pile;
}
function table(size: number) {
  const pile = new Pile();
  for (const x of [-0.95, 0.95]) for (const z of [-0.95, 0.95]) pile.add(tube(), STEEL, { at: [x, 0.6, z], size: [0.05, 1.2, 0.05] });
  pile
    .add(block(), "#f3ead8", { at: [0, 1.27, 0], size: [2.2, 0.14, 2.2] })
    .add(block(), "#8a2f8f", { at: [0, 1.2, 0], size: [2.26, 0.08, 2.26] });
  // Too tall to jump: chairs, boxes or party hats on top.
  if (size === 0) chairParts(pile, 0, 2.5, -1);
  else if (size === 1) for (let i = 0; i < 6; i++) pile.add(block(), i % 2 ? "#e2c792" : "#b8251d", { at: [(i % 3) * 0.05, 1.43 + i * 0.18, 0], turn: [0, i * 0.2, 0], size: [1, 0.17, 1] });
  else {
    for (const [x, z, color] of [[-0.6, 0.3, "#37d6c0"], [0.1, -0.3, "#ffc22e"], [0.7, 0.35, "#ff6b9a"]] as const)
      pile.add(cone(), color, { at: [x, 1.7, z], size: [0.24, 0.7, 0.24] });
    chairParts(pile, 0, 2.5, -1);
  }
  return pile;
}
const BUILD: Record<Kind, (size: number) => Pile> = { scrap, boxes: pizzaBoxes, chair, table };

function posterArt(ctx: CanvasRenderingContext2D) {
  const colors = ["#7a4522", "#5b4f9e", "#f4c81f", "#b8321f"];
  const words = ["CELEBRATE!", "ROCK!", "LET'S PARTY!", "FUN TIME"];
  colors.forEach((color, i) => {
    const x = i * 128;
    ctx.fillStyle = ["#f3e2b8", "#ffd9e4", "#c9ecf2", "#ffe6a8"][i];
    ctx.fillRect(x, 0, 128, 192);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + 64, 84, 36, 0, Math.PI * 2);
    ctx.arc(x + 36, 50, i === 1 ? 10 : 14, 0, Math.PI * 2);
    ctx.arc(x + 92, 50, i === 1 ? 10 : 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    for (const dx of [-14, 14]) {
      ctx.beginPath();
      ctx.arc(x + 64 + dx, 76, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#1b1820";
    for (const dx of [-13, 13]) ctx.fillRect(x + 61 + dx, 73, 6, 7);
    ctx.fillRect(x + 46, 98, 36, 5);
    ctx.fillStyle = "#8a1f2e";
    ctx.font = '30px "Bebas Neue", Impact, sans-serif';
    ctx.textAlign = "center";
    ctx.fillText(words[i], x + 64, 162, 108);
  });
}

// Specks, stains and drips, the same every time.
function grime(ctx: CanvasRenderingContext2D, seed: number, stains: number, drips: number) {
  const { width: w, height: h } = ctx.canvas;
  const rng = seeded(seed);
  for (let i = 0; i < stains; i++) {
    const [x, y, r] = [rng() * w, rng() * h, 12 + rng() * 60];
    const blot = ctx.createRadialGradient(x, y, 0, x, y, r);
    blot.addColorStop(0, `rgba(38,24,14,${0.1 + rng() * 0.22})`);
    blot.addColorStop(1, "rgba(38,24,14,0)");
    ctx.fillStyle = blot;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < drips; i++) {
    const [x, y, long] = [rng() * w, h * (0.56 + rng() * 0.12), 40 + rng() * 190];
    const run = ctx.createLinearGradient(0, y, 0, y + long);
    run.addColorStop(0, "rgba(28,16,12,0.42)");
    run.addColorStop(1, "rgba(28,16,12,0)");
    ctx.fillStyle = run;
    ctx.fillRect(x, y, 2 + rng() * 6, long);
  }
}
// Light from the hanging lamps, painted on, so it costs nothing to draw.
function pools(ctx: CanvasRenderingContext2D, y: number, rx: number, ry: number, dark: number) {
  const { width: w, height: h } = ctx.canvas;
  const shade = document.createElement("canvas");
  shade.width = w;
  shade.height = h;
  const over = shade.getContext("2d")!;
  over.fillStyle = `rgba(8,4,12,${dark})`;
  over.fillRect(0, 0, w, h);
  over.globalCompositeOperation = "destination-out";
  for (const x of LAMPS) {
    over.setTransform(rx, 0, 0, ry, (x / LOOP) * w, y);
    const pool = over.createRadialGradient(0, 0, 0, 0, 0, 1);
    pool.addColorStop(0, "rgba(0,0,0,1)");
    pool.addColorStop(0.45, "rgba(0,0,0,0.7)");
    pool.addColorStop(1, "rgba(0,0,0,0)");
    over.fillStyle = pool;
    over.fillRect(-1, -1, 2, 2);
  }
  ctx.drawImage(shade, 0, 0);
}
const LAMPS = [4, 12]; // metres into each stretch
const FLOOR_DEPTH = 24;
const WALL_HEIGHT = 16;

function floorArt(ctx: CanvasRenderingContext2D) {
  const { width: w, height: h } = ctx.canvas;
  const rng = seeded(4);
  for (let x = 0; x < LOOP; x++) {
    for (let z = 0; z < FLOOR_DEPTH; z++) {
      const worn = 8 - rng() * 14;
      ctx.fillStyle = (x + z) % 2 ? `hsl(38 20% ${72 + worn}%)` : `hsl(280 12% ${13 + worn * 0.4}%)`;
      ctx.fillRect((x * w) / LOOP, (z * h) / FLOOR_DEPTH, w / LOOP - 1, h / FLOOR_DEPTH - 1);
    }
  }
  grime(ctx, 9, 46, 0);
  pools(ctx, h * (4 / FLOOR_DEPTH), w * 0.25, h * 0.36, 0.6);
}
// Painted in greys; the room's colour goes over it.
function wallArt(ctx: CanvasRenderingContext2D) {
  const { width: w, height: h } = ctx.canvas;
  const metre = h / WALL_HEIGHT;
  ctx.fillStyle = "#e6e0da";
  ctx.fillRect(0, 0, w, h);
  // Faded stripes above, boards below.
  ctx.fillStyle = "rgba(0,0,0,0.09)";
  for (let i = 0; i < 16; i++) ctx.fillRect((i * w) / 16, 0, w / 32, h);
  ctx.fillStyle = "#93887f";
  ctx.fillRect(0, h - 1.7 * metre, w, 1.7 * metre);
  ctx.fillStyle = "#5d534d";
  for (let i = 0; i < 32; i++) ctx.fillRect((i * w) / 32, h - 1.7 * metre, 2, 1.7 * metre);
  grime(ctx, 21, 40, 26);
  pools(ctx, h - 4 * metre, w * 0.24, metre * 5, 0.58);
}

export function createScene(canvas: HTMLCanvasElement, { calm }: { calm: boolean }) {
  const stage = createStage(canvas, { shadows: false }); // round shadows are painted below
  const { scene, camera, renderer } = stage;
  const backdrop = new THREE.Color("#0c0710");
  scene.background = backdrop;
  scene.fog = new THREE.Fog(backdrop, 16, 48);
  const fill = new THREE.HemisphereLight("#ffe9d2", "#2c1f3a", 1.35);
  scene.add(fill);
  const lamp = stage.lamp("#fff1d6", 2.3, [-2, 10, 7], 11);
  lamp.target.position.set(5, 0, 0);
  const painted = new THREE.MeshLambertMaterial({ vertexColors: true });

  // ---- the hall ----
  const LENGTH = 112;
  const lining = (height: number, draw: (ctx: CanvasRenderingContext2D) => void) => {
    const art = canvasTexture(1024, 1024, draw);
    art.wrapS = THREE.RepeatWrapping;
    art.repeat.set(LENGTH / LOOP, 1);
    return new THREE.Mesh(new THREE.PlaneGeometry(LENGTH, height), new THREE.MeshLambertMaterial({ map: art }));
  };
  const floor = lining(FLOOR_DEPTH, floorArt);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(LENGTH / 2 - LOOP, 0, FLOOR_DEPTH / 2 - 3.6);
  const wall = lining(WALL_HEIGHT, wallArt);
  wall.position.set(LENGTH / 2 - LOOP, WALL_HEIGHT / 2, -3.6);
  scene.add(floor, wall);
  const wallMaterial = wall.material;
  const trimMaterial = new THREE.MeshLambertMaterial();
  for (const [y, h] of [[0.2, 0.4], [1.7, 0.14], [6.6, 0.3]]) {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(120, h, 0.14), trimMaterial);
    trim.position.set(40, y, -3.54);
    scene.add(trim);
  }

  // One stretch of decoration, repeated down the hall.
  const decor = new Pile();
  for (const x of [0, LOOP / 2]) {
    decor
      .add(tube(0.9), "#a39a8a", { at: [x, 3.3, -3.3], size: [0.34, 6.6, 0.34] })
      .add(block(), "#6f5a38", { at: [x, 0.25, -3.3], size: [0.9, 0.5, 0.9] });
  }
  // Hanging lamps.
  for (const x of LAMPS) {
    decor
      .add(tube(), "#1d1a20", { at: [x, 7.6, -1.6], size: [0.02, 2.6, 0.02] })
      .add(tube(0.25), "#3d5a4c", { at: [x, 6.25, -1.6], size: [0.62, 0.36, 0.62] })
      .add(ball(12, 8), "#fff3c4", { at: [x, 6.08, -1.6], size: 0.2 });
  }
  // Bunting between the pillars, some of it gone.
  const flags = ["#a84c38", "#b3934a", "#3f8279", "#665489"];
  for (let i = 1; i < 32; i++) {
    const t = (i % 16) / 16;
    if (!t || i % 7 === 3) continue;
    decor.add(cone(3), flags[i % 4], { at: [i * (LOOP / 32), 5.9 - Math.sin(t * Math.PI) * 0.9, -3.1], turn: [0, 0, Math.PI + ((i * 13) % 5) * 0.12 - 0.2], size: [0.2, 0.42, 0.04] });
  }
  // Balloons and a present.
  for (const [x, y, color] of [[3, 3.9, "#a3292e"], [3.5, 4.5, "#b88c2c"], [2.6, 4.7, "#30608f"]] as const) {
    decor.add(ball(14, 10), color, { at: [x, y, -2.9], size: [0.32, 0.4, 0.32] });
    decor.add(tube(), "#ddd", { at: [(x + 3) / 2, (y + 0.8) / 2, -2.9], turn: [0, 0, (3 - x) / (y - 0.8)], size: [0.012, y - 0.8, 0.012] });
  }
  decor
    .add(block(), "#8a2f8f", { at: [3, 0.45, -2.9], size: [0.9, 0.9, 0.9] })
    .add(block(), "#ffc22e", { at: [3, 0.45, -2.9], size: [0.16, 0.92, 0.92] });
  const decorShape = decor.merge();
  const posters = canvasTexture(512, 192, posterArt);
  const posterMaterial = new THREE.MeshLambertMaterial({ map: posters, color: "#b5a898" });
  const stretches: THREE.Group[] = [];
  const COPIES = 5;
  for (let i = 0; i < COPIES; i++) {
    const group = new THREE.Group();
    const mesh = new THREE.Mesh(decorShape, painted);
    group.add(mesh);
    [5.8, 10.6, 13.4].forEach((x, p) => {
      const shape = new THREE.PlaneGeometry(1.5, 2.25);
      const { uv } = shape.attributes;
      for (let v = 0; v < uv.count; v++) uv.setX(v, (uv.getX(v) + ((i + p) % 4)) / 4);
      const poster = new THREE.Mesh(shape, posterMaterial);
      poster.position.set(x, 3.5, -3.55);
      poster.rotation.z = p === 1 ? 0.13 : -0.03;
      group.add(poster);
    });
    scene.add(group);
    stretches.push(group);
  }

  // ---- Foxy ----
  const factory = createPlushFactory();
  const foxy = new THREE.Group();
  foxy.rotation.y = Math.PI / 2; // built facing the camera, runs to the right
  scene.add(foxy);
  const part = (pile: Pile, parent: THREE.Object3D, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(pile.merge(), painted);
    const joint = new THREE.Group();
    joint.position.set(x, y, z);
    joint.add(mesh);
    parent.add(joint);
    return joint;
  };
  const hips = new THREE.Group();
  foxy.add(hips);
  const torso = part(
    new Pile()
      .add(ball(), RED, { at: [0, 0.3, 0], size: [0.25, 0.36, 0.2] })
      .add(ball(), "#e6b98a", { at: [0, 0.28, 0.07], size: [0.17, 0.26, 0.15] })
      .add(ball(), BROWN, { at: [0, 0, 0], size: [0.24, 0.17, 0.2] })
      // His tail.
      .add(limb(0.07, 0.32), RED, { at: [0, 0.05, -0.33], turn: [-1.1, 0, 0] })
      .add(ball(10, 8), "#e6b98a", { at: [0, 0.15, -0.54], size: [0.07, 0.07, 0.1] }),
    hips,
    0,
    0,
    0
  );
  const { group: head, eyes, hurt } = factory.make("foxy");
  // The plush felt is dear to draw, and too small to see here.
  head.traverse((o) => o instanceof THREE.Mesh && (o.material = painted));
  head.scale.setScalar(0.52);
  head.position.set(0, 0.86, 0.05);
  torso.add(head);
  const arms = [-1, 1].map((side) => {
    const pile = new Pile().add(limb(0.065, 0.2), RED, { at: [0, -0.14, 0] }).add(limb(0.055, 0.18), RED, { at: [0, -0.34, 0.1], turn: [-0.9, 0, 0] });
    if (side < 0) pile.add(ring(0.16, Math.PI * 1.35), "#d5dae2", { at: [0, -0.43, 0.3], turn: [0, Math.PI / 2, -0.6], size: 0.1 });
    else pile.add(ball(10, 8), RED, { at: [0, -0.4, 0.24], size: 0.085 });
    return part(pile, torso, side * 0.28, 0.5, 0);
  });
  const legs = [-1, 1].map((side) => {
    const thigh = part(new Pile().add(limb(0.095, 0.2), BROWN, { at: [0, -0.16, 0] }), hips, side * 0.13, 0, 0);
    const shin = part(
      new Pile()
        .add(ball(10, 8), STEEL, { size: 0.07 })
        .add(tube(), STEEL, { at: [0, -0.18, 0], size: [0.04, 0.34, 0.04] })
        .add(block(), "#c9ced6", { at: [0, -0.36, 0.06], size: [0.13, 0.07, 0.26] }),
      thigh,
      0,
      -0.33,
      0
    );
    return { thigh, shin };
  });
  const LEG = 0.72; // hips to soles

  // ---- obstacles on screen ----
  const shadowArt = canvasTexture(64, 64, (ctx) => {
    const blob = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    blob.addColorStop(0, "rgba(0,0,0,0.75)");
    blob.addColorStop(0.5, "rgba(0,0,0,0.5)");
    blob.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = blob;
    ctx.fillRect(0, 0, 64, 64);
  });
  const shadowShape = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const shadowMaterial = new THREE.MeshBasicMaterial({ map: shadowArt, transparent: true, depthWrite: false });
  const shadow = (wide: number, deep: number) => {
    const mesh = new THREE.Mesh(shadowShape, shadowMaterial);
    mesh.scale.set(wide, 1, deep);
    mesh.position.y = 0.015;
    return mesh;
  };
  const foxyShadow = shadow(1.5, 1.1);
  scene.add(foxyShadow);

  // Every obstacle is built before the run and used again, because building
  // one halfway makes a phone stutter.
  const EACH = 3;
  const spare = new Map<string, THREE.Mesh[]>();
  const shown = new Map<number, { mesh: THREE.Mesh; key: string }>();
  function build(kind: Kind, size: number, shape: THREE.BufferGeometry) {
    const mesh = new THREE.Mesh(shape, painted);
    const { min, max } = shape.boundingBox!;
    mesh.add(shadow((max.x - min.x) * 1.5, (max.z - min.z) * 1.5));
    scene.add(mesh);
    spare.get(kind + size)!.push(mesh);
  }
  for (const kind of Object.keys(BUILD) as Kind[]) {
    for (let size = 0; size < 3; size++) {
      spare.set(kind + size, []);
      const shape = BUILD[kind](size).merge();
      shape.computeBoundingBox();
      for (let i = 0; i < EACH; i++) build(kind, size, shape);
    }
  }
  function meshFor(o: Obstacle) {
    const key = o.kind + o.size;
    const pile = spare.get(key)!;
    if (!pile.length) {
      const twin = [...shown.values()].find((other) => other.key === key)!;
      build(o.kind, o.size, twin.mesh.geometry);
    }
    const mesh = pile.pop()!;
    shown.set(o.id, { mesh, key });
    return mesh;
  }
  function putAway(id: number) {
    const { mesh, key } = shown.get(id)!;
    mesh.visible = false;
    spare.get(key)!.push(mesh);
    shown.delete(id);
  }

  const bits = createBits(scene, 40);
  let current: Game | null = null;
  let strolled = 0; // metres Foxy jogs while nobody plays
  let duckiness = 0;
  let airiness = 0;
  let squash = 0; // a landing, bouncing out
  let squashSpeed = 0;
  let fallen = 0;
  let clock = 0;

  const show = {
    jump: () => bits.burst(-0.1, 0.1, 0, calm ? 2 : 5, ["#cfc4b0"], 1),
    land: () => {
      squashSpeed = calm ? 0 : 3.2;
      bits.burst(0, 0.1, 0, calm ? 2 : 6, ["#cfc4b0"], 1.4);
    },
    crash: () => bits.burst(0.5, 0.8, 0.2, calm ? 4 : 16, ["#ffd23e", "#fff", STEEL], 4),
  };

  // ---- camera ----
  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  const tallEye = new THREE.Vector3(-5.6, 5.1, 6.2);
  const tallLook = new THREE.Vector3(3.2, 0.9, -0.3);
  const LOOKAHEAD = 0.9; // seconds of hall to show, at any speed
  function aim(speed: number) {
    // Wide screens watch from the side, further back as Foxy speeds up. Tall
    // ones look down the hall from behind, which shows plenty.
    const tall = THREE.MathUtils.clamp((1.5 - camera.aspect) / 0.75, 0, 1);
    const fov = THREE.MathUtils.lerp(36, 46, tall);
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    const middle = Math.max(5, (speed * LOOKAHEAD - 2) / 2); // 2 m behind Foxy to the lookahead
    const away = Math.max(11, (middle + 2) / (Math.tan(THREE.MathUtils.degToRad(fov / 2)) * camera.aspect));
    eye.set(middle, 1.2 + away * 0.18, away).lerp(tallEye, tall);
    look.set(middle, 0.9 + away * 0.1, 0).lerp(tallLook, tall);
  }

  const tint = new THREE.Color();
  function render(game: Game, dt: number, phase: Phase) {
    clock += dt;
    if (game !== current) {
      current = game;
      for (const id of [...shown.keys()]) putAway(id);
      fallen = 0;
    }
    const idle = phase === "ready";
    if (idle && !calm) strolled += dt * 6;
    const way = idle ? strolled : game.distance;
    const speed = phase === "playing" ? game.speed : idle ? 6 : 0;

    aim(idle ? START_SPEED : game.speed);

    floor.material.map!.offset.x = wallMaterial.map!.offset.x = (way / LOOP) % 1;
    stretches.forEach((group, i) => (group.position.x = -16 + i * LOOP - (way % LOOP)));

    const live = idle ? [] : game.obstacles;
    for (const o of live) {
      const mesh = shown.get(o.id)?.mesh ?? meshFor(o);
      mesh.position.x = o.x - game.distance;
      mesh.visible = mesh.position.x < 56;
    }
    for (const id of shown.keys()) if (!live.some((o) => o.id === id)) putAway(id);

    // Foxy's stride follows the distance, so his feet don't skate.
    const crashed = game.over && !idle;
    fallen = crashed ? Math.min(1, fallen + dt * 3.5) : 0;
    duckiness = THREE.MathUtils.damp(duckiness, game.ducking && !idle && !crashed ? 1 : 0, 22, dt);
    const air = !idle && game.y > 0;
    airiness = THREE.MathUtils.damp(airiness, air ? 1 : 0, air ? 20 : 30, dt);
    squashSpeed += (-squash * 420 - squashSpeed * 24) * dt;
    squash += squashSpeed * dt;
    const mix = (run: number, jump: number) => THREE.MathUtils.lerp(run, jump, airiness);
    const stride = calm && idle ? 0.6 : way * 1.75;
    const rush = (speed || 6) / 21; // longer, lower strides as he speeds up
    const reach = 0.8 + rush * 0.3 - duckiness * 0.3;
    legs.forEach(({ thigh, shin }, i) => {
      const a = stride + i * Math.PI;
      thigh.rotation.x = -mix(Math.sin(a) * reach, i ? 0.95 : -0.55) - duckiness * 0.9;
      shin.rotation.x = mix(0.2 + Math.max(0, Math.cos(a)) * (1.1 + rush * 0.5), i ? 1.25 : 0.7) + duckiness * 1.1;
    });
    const rising = THREE.MathUtils.clamp(game.rise / 13, -1, 1);
    arms.forEach((arm, i) => (arm.rotation.x = mix(Math.sin(stride + i * Math.PI) * 1.05 - duckiness * 0.6, -1.3 + i * 0.5 + rising * 0.5)));
    const bounce = crashed ? 0 : Math.abs(Math.sin(stride)) * 0.09 * (1 - airiness);
    hips.position.y = LEG - duckiness * 0.38 + bounce - squash;
    hips.scale.set(1 + squash * 0.6, 1 - squash, 1 + squash * 0.6);
    torso.rotation.set(0.1 + rush * 0.2 + duckiness * 1.05 - airiness * rising * 0.22, Math.sin(stride) * 0.16 * (1 - airiness), 0);
    // His head lags behind the bounce.
    head.rotation.set(-0.1 - duckiness * 0.95 + Math.sin(stride * 2 - 0.9) * 0.07, -torso.rotation.y * 0.8, Math.sin(stride - 0.6) * 0.05);
    const high = Math.max(0, 1 - game.y * 0.3);
    foxyShadow.scale.set(1.5 * (idle ? 1 : high), 1, 1.1 * (idle ? 1 : high));
    foxy.position.set(-fallen * 0.9, (idle ? 0 : game.y) * (1 - fallen) + Math.sin(fallen * Math.PI) * 0.5 + fallen * 0.12, 0);
    hips.rotation.x = -fallen * 1.45; // flat on his back
    eyes.visible = !crashed;
    hurt.visible = crashed;

    bits.move(dt, speed);

    // Walk into the next hall.
    const room = way / ROOM_LENGTH;
    const t = THREE.MathUtils.smoothstep(room % 1, 0.9, 1);
    const [a, b] = [ROOMS[Math.floor(room) % ROOMS.length], ROOMS[(Math.floor(room) + 1) % ROOMS.length]];
    wallMaterial.color.set(a[0]).lerp(tint.set(b[0]), t);
    trimMaterial.color.set(a[1]).lerp(tint.set(b[1]), t);
    lamp.color.set(a[2]).lerp(tint.set(b[2]), t);

    // An old lamp: steady, then a stutter.
    const fit = Math.sin(clock * 0.7) > 0.93 && !calm ? 0.72 + 0.28 * Math.sign(Math.sin(clock * 41)) : 1;
    lamp.intensity = 2.3 * (0.85 + 0.15 * fit);

    const shake = crashed && !calm && fallen < 1 ? (1 - fallen) * 0.16 : 0;
    camera.position.set(eye.x + Math.sin(clock * 70) * shake, eye.y + Math.cos(clock * 83) * shake, eye.z);
    camera.lookAt(look);
    renderer.render(scene, camera);
  }

  // Draw everything once, so nothing is left to send to the graphics chip later.
  for (const pile of spare.values()) for (const mesh of pile) mesh.frustumCulled = false;
  hurt.visible = true;
  renderer.render(scene, camera);
  hurt.visible = false;
  for (const pile of spare.values()) for (const mesh of pile) Object.assign(mesh, { frustumCulled: true, visible: false });

  function dispose() {
    factory.dispose();
    stage.dispose();
  }
  return { resize: stage.resize, soften: stage.soften, render, show, dispose };
}
