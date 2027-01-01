// Run, Foxy, Run! in 3D: Foxy runs on the spot while the pizzeria's halls go by.
import * as THREE from "three";
import type { Phase } from "../arcade/useArcade";
import { canvasTexture, createBits, createStage } from "../three/stage";
import { Pile, ball, block, cone, ring, tube } from "../three/pile";
import { createPlushFactory } from "../whack/plush";
import { START_SPEED, type Game, type Kind, type Obstacle } from "./engine";

const LOOP = 16; // metres before the hall repeats
const RED = "#b8321f";
const BROWN = "#7c5a34";
const STEEL = "#9aa0a8";

// The halls change every 250 m: wall, trim, light.
const ROOMS = [
  ["#5a2c6e", "#ffc22e", "#ffe3b8"],
  ["#1f5f6b", "#ff8a5c", "#d6f4ff"],
  ["#7a2b2b", "#f3dd6d", "#ffd9b0"],
  ["#2c3a6e", "#37d6c0", "#d8dcff"],
  ["#3c4a2c", "#e2a63c", "#e6ffc8"],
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

export function createScene(canvas: HTMLCanvasElement, { calm }: { calm: boolean }) {
  const stage = createStage(canvas);
  const { scene, camera, renderer } = stage;
  const backdrop = new THREE.Color("#1a0f22");
  scene.background = backdrop;
  scene.fog = new THREE.Fog(backdrop, 24, 58);
  const fill = new THREE.HemisphereLight("#ffe9d2", "#3a2450", 1.5);
  scene.add(fill);
  const lamp = stage.lamp("#fff1d6", 2.4, [-2, 10, 7], 11);
  lamp.target.position.set(5, 0, 0);
  const painted = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });

  // ---- the hall ----
  const tiles = canvasTexture(128, 128, (ctx) => {
    ctx.fillStyle = "#e8dfcb";
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = "#26202c";
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillRect(64, 64, 64, 64);
  });
  tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping;
  tiles.repeat.set(60, 12);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 24), new THREE.MeshStandardMaterial({ map: tiles, roughness: 0.35 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(40, 0, 8.4);
  floor.receiveShadow = true;
  scene.add(floor);

  const wallMaterial = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  const trimMaterial = new THREE.MeshStandardMaterial({ roughness: 0.4 });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(120, 16), wallMaterial);
  wall.position.set(40, 8, -3.6);
  wall.receiveShadow = true;
  scene.add(wall);
  for (const [y, h] of [[0.2, 0.4], [1.7, 0.14], [6.6, 0.3]]) {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(120, h, 0.14), trimMaterial);
    trim.position.set(40, y, -3.54);
    scene.add(trim);
  }

  // One stretch of decoration, repeated down the hall.
  const decor = new Pile();
  for (const x of [0, LOOP / 2]) {
    decor
      .add(tube(0.9), "#e9e0cc", { at: [x, 3.3, -3.3], size: [0.34, 6.6, 0.34] })
      .add(block(), "#b99a5c", { at: [x, 0.25, -3.3], size: [0.9, 0.5, 0.9] });
  }
  // Bunting between the pillars.
  const flags = ["#ff6b4a", "#ffd23e", "#37d6c0", "#8d6bd1"];
  for (let i = 1; i < 32; i++) {
    const t = (i % 16) / 16;
    if (!t) continue;
    decor.add(cone(3), flags[i % 4], { at: [i * (LOOP / 32), 5.9 - Math.sin(t * Math.PI) * 0.9, -3.1], turn: [0, 0, Math.PI], size: [0.2, 0.42, 0.04] });
  }
  // Balloons and a present.
  for (const [x, y, color] of [[3, 3.9, "#e3262f"], [3.5, 4.5, "#ffc22e"], [2.6, 4.7, "#2f7fd6"]] as const) {
    decor.add(ball(), color, { at: [x, y, -2.9], size: [0.32, 0.4, 0.32] });
    decor.add(tube(), "#ddd", { at: [(x + 3) / 2, (y + 0.8) / 2, -2.9], turn: [0, 0, (3 - x) / (y - 0.8)], size: [0.012, y - 0.8, 0.012] });
  }
  decor
    .add(block(), "#8a2f8f", { at: [3, 0.45, -2.9], size: [0.9, 0.9, 0.9] })
    .add(block(), "#ffc22e", { at: [3, 0.45, -2.9], size: [0.16, 0.92, 0.92] });
  const decorShape = decor.merge();
  const posters = canvasTexture(512, 192, posterArt);
  const posterMaterial = new THREE.MeshStandardMaterial({ map: posters, roughness: 0.8 });
  const stretches: THREE.Group[] = [];
  const COPIES = 5;
  for (let i = 0; i < COPIES; i++) {
    const group = new THREE.Group();
    const mesh = new THREE.Mesh(decorShape, painted);
    mesh.receiveShadow = true;
    group.add(mesh);
    [5.8, 10.6, 13.4].forEach((x, p) => {
      const shape = new THREE.PlaneGeometry(1.5, 2.25);
      const { uv } = shape.attributes;
      for (let v = 0; v < uv.count; v++) uv.setX(v, (uv.getX(v) + ((i + p) % 4)) / 4);
      const poster = new THREE.Mesh(shape, posterMaterial);
      poster.position.set(x, 3.5, -3.55);
      poster.rotation.z = p % 2 ? 0.04 : -0.03;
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
    mesh.castShadow = true;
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
  const shapes = new Map<string, THREE.BufferGeometry>();
  const shown = new Map<number, THREE.Mesh>();
  function meshFor(o: Obstacle) {
    const key = `${o.kind}${o.size}`;
    let shape = shapes.get(key);
    if (!shape) shapes.set(key, (shape = BUILD[o.kind](o.size).merge()));
    const mesh = new THREE.Mesh(shape, painted);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    shown.set(o.id, mesh);
    return mesh;
  }

  const bits = createBits(scene, 40);
  let current: Game | null = null;
  let strolled = 0; // metres Foxy jogs while nobody plays
  let duckiness = 0;
  let fallen = 0;
  let clock = 0;

  const show = {
    jump: () => bits.burst(-0.1, 0.1, 0, calm ? 2 : 5, ["#cfc4b0"], 1),
    land: () => bits.burst(0, 0.1, 0, calm ? 2 : 6, ["#cfc4b0"], 1.4),
    crash: () => bits.burst(0.5, 0.8, 0.2, calm ? 4 : 16, ["#ffd23e", "#fff", STEEL], 4),
  };

  // ---- camera ----
  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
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
    eye.set(middle, 1.2 + away * 0.18, away).lerp(new THREE.Vector3(-5.6, 5.1, 6.2), tall);
    look.set(middle, 0.9 + away * 0.1, 0).lerp(new THREE.Vector3(3.2, 0.9, -0.3), tall);
  }

  const tint = new THREE.Color();
  function render(game: Game, dt: number, phase: Phase) {
    clock += dt;
    if (game !== current) {
      current = game;
      for (const mesh of shown.values()) scene.remove(mesh);
      shown.clear();
      fallen = 0;
    }
    const idle = phase === "ready";
    if (idle && !calm) strolled += dt * 6;
    const way = idle ? strolled : game.distance;
    const speed = phase === "playing" ? game.speed : idle ? 6 : 0;

    aim(idle ? START_SPEED : game.speed);

    tiles.offset.x = (way / 2) % 1;
    stretches.forEach((group, i) => (group.position.x = -16 + i * LOOP - (way % LOOP)));

    const live = idle ? [] : game.obstacles;
    for (const o of live) {
      const mesh = shown.get(o.id) ?? meshFor(o);
      mesh.position.x = o.x - game.distance;
      mesh.visible = mesh.position.x < 56;
    }
    for (const [id, mesh] of shown) {
      if (live.some((o) => o.id === id)) continue;
      scene.remove(mesh);
      shown.delete(id);
    }

    // Foxy's stride follows the distance, so his feet don't skate.
    const crashed = game.over && !idle;
    fallen = crashed ? Math.min(1, fallen + dt * 3.5) : 0;
    duckiness = THREE.MathUtils.damp(duckiness, game.ducking && !idle && !crashed ? 1 : 0, 22, dt);
    const air = !idle && game.y > 0;
    const stride = calm && idle ? 0.6 : way * 1.75;
    const reach = air ? 0.55 : 0.95 - duckiness * 0.3;
    legs.forEach(({ thigh, shin }, i) => {
      const a = stride + i * Math.PI;
      const swing = air ? (i ? 0.9 : -0.5) : Math.sin(a) * reach;
      thigh.rotation.x = -swing - duckiness * 0.9;
      shin.rotation.x = (air ? 0.9 : 0.25 + Math.max(0, Math.cos(a)) * 1.2) + duckiness * 1.1;
    });
    arms.forEach((arm, i) => (arm.rotation.x = air ? -1.6 + i * 0.5 : Math.sin(stride + i * Math.PI) * 0.9 - duckiness * 0.6));
    const bounce = air || crashed ? 0 : Math.abs(Math.sin(stride)) * 0.07;
    hips.position.y = LEG - duckiness * 0.38 + bounce;
    torso.rotation.x = 0.16 + duckiness * 1.05 + (air ? -0.1 : 0);
    head.rotation.x = -0.1 - duckiness * 0.95;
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

    const shake = crashed && !calm && fallen < 1 ? (1 - fallen) * 0.16 : 0;
    camera.position.set(eye.x + Math.sin(clock * 70) * shake, eye.y + Math.cos(clock * 83) * shake, eye.z);
    camera.lookAt(look);
    renderer.render(scene, camera);
  }

  function dispose() {
    for (const shape of shapes.values()) shape.dispose();
    factory.dispose();
    stage.dispose();
  }
  return { resize: stage.resize, soften: stage.soften, render, show, dispose };
}
