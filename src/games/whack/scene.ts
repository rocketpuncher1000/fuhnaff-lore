// The arcade cabinet, drawn with Three.js. It shows whatever the engine says
// and reports which hole was tapped; it knows none of the rules.
import * as THREE from "three";
import { drawLed } from "../led";
import { canvasTexture, isHandheld } from "../three/stage";
import { HOLES, KINDS, type Kind, type Slot } from "./engine";
import { createPlushFactory, type PlushHead } from "./plush";

export type Board = { time: string; score: string; combo: string; best: string; rush: boolean };

const TILT = 0.3; // the playfield leans towards the player
const DECK = { width: 6.1, depth: 5.7, thickness: 0.3 };
const HOLE_RADIUS = 0.8;
const PITCH = { x: 1.92, z: 1.78 };
const DOWN = -2; // where a hidden head waits, under the playfield
const UP = 0.62;
const RISE_SECONDS = 0.13;
const SWING_SECONDS = 0.2;
const LED_COLOR = "#ff3b2f";

const holeAt = (i: number) => new THREE.Vector3(((i % 3) - 1) * PITCH.x, 0, (Math.floor(i / 3) - 1) * PITCH.z + 0.12);

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, turn = 0) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = turn + (i * Math.PI) / 5 - Math.PI / 2;
    const radius = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * radius, y + Math.sin(a) * radius);
  }
  ctx.fill();
}

function marqueeArt(ctx: CanvasRenderingContext2D) {
  const { width: w, height: h } = ctx.canvas;
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#5a1f86");
  sky.addColorStop(1, "#c42f5e");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = i % 2 ? "rgba(255,210,70,0.16)" : "transparent";
    ctx.beginPath();
    ctx.moveTo(w / 2, h * 1.2);
    ctx.arc(w / 2, h * 1.2, w, Math.PI + (i * Math.PI) / 24, Math.PI + ((i + 1) * Math.PI) / 24);
    ctx.fill();
  }
  for (const [x, y, r] of [[70, 60, 26], [110, 190, 18], [w - 70, 60, 26], [w - 110, 190, 18]]) star(ctx, x, y, r, "#ffd23e", 0.2);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.font = `${h * 0.72}px "Bebas Neue", Impact, sans-serif`;
  const text = "WHACK-A-PLUSH";
  const squeeze = Math.min(1, (w * 0.82) / ctx.measureText(text).width);
  ctx.setTransform(squeeze, 0, 0, 1, w / 2, h * 0.54);
  ctx.lineWidth = 26;
  ctx.strokeStyle = "#2a0d3f";
  ctx.strokeText(text, 0, 4);
  const gold = ctx.createLinearGradient(0, -h * 0.3, 0, h * 0.3);
  gold.addColorStop(0, "#fff4b8");
  gold.addColorStop(0.5, "#ffc928");
  gold.addColorStop(1, "#ff8a1e");
  ctx.fillStyle = gold;
  ctx.fillText(text, 0, 0);
}

function sideArt(ctx: CanvasRenderingContext2D) {
  const { width: w, height: h } = ctx.canvas;
  ctx.fillStyle = "#3a1a63";
  ctx.fillRect(0, 0, w, h);
  ["#ffc928", "#ef5a2a", "#c42f5e"].forEach((color, i) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.moveTo(-20, h * 0.75 + i * 34);
    ctx.bezierCurveTo(w * 0.5, h * 0.7 + i * 34, w * 0.4, h * 0.3 + i * 34, w + 20, h * 0.2 + i * 34);
    ctx.stroke();
  });
  for (let i = 0; i < 14; i++) star(ctx, (i * 97) % w, (i * 173) % h, 8 + ((i * 7) % 12), "rgba(255,255,255,0.5)", i);
}

function deckArt(ctx: CanvasRenderingContext2D) {
  const { width: w, height: h } = ctx.canvas;
  const felt = ctx.createRadialGradient(w / 2, h / 2, 60, w / 2, h / 2, w * 0.75);
  felt.addColorStop(0, "#2b7f78");
  felt.addColorStop(1, "#0c3a44");
  ctx.fillStyle = felt;
  ctx.fillRect(0, 0, w, h);
  const colors = ["#c9a53a", "#b5533c", "#bdb49c", "#6a559c"];
  for (let i = 0; i < 90; i++) {
    const [x, y] = [(i * 263 + 40) % w, (i * 389 + 90) % h];
    if (i % 3 === 0) star(ctx, x, y, 11, colors[i % 4], i);
    else {
      ctx.fillStyle = colors[i % 4];
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function floorArt(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = "#2a1838";
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = "#0f0a16";
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillRect(64, 64, 64, 64);
}

const easeOutBack = (t: number) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;

export type Scene = ReturnType<typeof createScene>;

export function createScene(canvas: HTMLCanvasElement, { calm }: { calm: boolean }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 1, 80);
  const textures: THREE.Texture[] = [];
  const keep = <T extends THREE.Texture>(texture: T) => {
    textures.push(texture);
    return texture;
  };
  const paint = (color: string, more: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.45, ...more });

  // ---- lights ----
  scene.add(new THREE.HemisphereLight("#e9d6d0", "#1f1630", 0.95));
  const lamp = new THREE.DirectionalLight("#ffe2b0", 2.7);
  lamp.position.set(-3.5, 10, 7);
  lamp.target.position.set(0, 0, 0);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.bias = -0.0006;
  lamp.shadow.normalBias = 0.03;
  lamp.shadow.radius = 4;
  Object.assign(lamp.shadow.camera, { left: -5, right: 5, top: 6, bottom: -5, near: 1, far: 24 });
  const pink = new THREE.PointLight("#ff4f7a", 30, 16);
  pink.position.set(5.5, 3, 4);
  const teal = new THREE.PointLight("#3fa8b8", 22, 16);
  teal.position.set(-5.5, 1, 4);
  scene.add(lamp, lamp.target, pink, teal);

  // ---- the room ----
  const floorTexture = keep(canvasTexture(128, 128, floorArt));
  floorTexture.wrapS = floorTexture.wrapT = THREE.RepeatWrapping;
  floorTexture.repeat.set(14, 14);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(50, 50), new THREE.MeshStandardMaterial({ map: floorTexture, roughness: 0.35 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -5.2;
  scene.add(floor);
  scene.fog = new THREE.Fog("#130d18", 20, 40);

  // ---- the cabinet ----
  const cabinet = new THREE.Group();
  scene.add(cabinet);
  const purple = paint("#43206f");
  const gold = paint("#ffc22e", { roughness: 0.3, metalness: 0.35 });
  const dark = paint("#17121d", { roughness: 0.7 });

  const profile = new THREE.Shape();
  // Seen from the side: x is towards the player, y is up.
  ([[3.5, -5.2], [3.5, -0.75], [3.1, -0.35], [-0.9, 1.15], [-1.55, 1.7], [-2.2, 3.6], [-2, 3.8], [-2, 5.55], [-3.6, 5.55], [-3.6, -5.2]] as const).forEach(
    ([x, y], i) => (i ? profile.lineTo(x, y) : profile.moveTo(x, y))
  );
  const sideShape = new THREE.ExtrudeGeometry(profile, { depth: 0.22, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 });
  const sideTexture = keep(canvasTexture(512, 768, sideArt));
  sideTexture.repeat.set(1 / 7.1, 1 / 10.5);
  sideTexture.offset.set(0.5, 0.5);
  const sideMaterials = [new THREE.MeshStandardMaterial({ map: sideTexture, roughness: 0.4 }), gold];
  for (const x of [-3.42, 3.2]) {
    const side = new THREE.Mesh(sideShape, sideMaterials);
    side.rotation.y = -Math.PI / 2;
    side.position.set(x + 0.22, 0, 0);
    side.castShadow = true;
    cabinet.add(side);
  }

  const box = (w: number, h: number, d: number, material: THREE.Material | THREE.Material[], x: number, y: number, z: number, tilt = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.rotation.x = tilt;
    mesh.receiveShadow = true;
    cabinet.add(mesh);
    return mesh;
  };
  box(6.4, 4.2, 0.2, purple, 0, -3.1, 3.3); // front
  box(6.4, 5, 0.2, dark, 0, 2.7, -3); // behind the scoreboard
  box(6.4, 0.22, 0.75, gold, 0, -0.93, 3.1, 0.18); // the lip
  // Coin doors.
  for (const x of [-0.75, 0.75]) {
    box(1.1, 1.5, 0.1, dark, x, -3.2, 3.42);
    box(0.5, 0.34, 0.12, paint("#ff5a36", { emissive: "#ff3a18", emissiveIntensity: 0.9 }), x, -2.85, 3.46);
  }

  // The marquee sticks out above, lit from inside.
  const marqueeTexture = keep(canvasTexture(1024, 256, marqueeArt));
  const marqueeMaterial = new THREE.MeshBasicMaterial({ map: marqueeTexture, toneMapped: false });
  box(6.4, 1.55, 0.95, [purple, purple, gold, dark, marqueeMaterial, purple], 0, 4.7, -2.6);
  // The font may arrive after the first drawing.
  document.fonts
    ?.load('40px "Bebas Neue"')
    .then(() => {
      const ctx = (marqueeTexture.image as HTMLCanvasElement).getContext("2d")!;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      marqueeArt(ctx);
      marqueeTexture.needsUpdate = true;
    })
    .catch(() => {});

  // Bulbs running round the marquee.
  const bulbSpots: THREE.Vector3[] = [];
  for (let i = 0; i <= 16; i++) for (const y of [3.99, 5.41]) bulbSpots.push(new THREE.Vector3(-3.04 + i * 0.38, y, -2.1));
  for (let i = 1; i < 4; i++) for (const x of [-3.04, 3.04]) bulbSpots.push(new THREE.Vector3(x, 3.99 + i * 0.355, -2.1));
  bulbSpots.sort((a, b) => Math.atan2(a.y - 4.7, a.x) - Math.atan2(b.y - 4.7, b.x));
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 10, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), bulbSpots.length);
  const bulbOn = new THREE.Color("#fff0b0");
  const bulbOff = new THREE.Color("#8a5a12");
  bulbSpots.forEach((spot, i) => {
    bulbs.setMatrixAt(i, new THREE.Matrix4().setPosition(spot));
    bulbs.setColorAt(i, i % 3 ? bulbOff : bulbOn);
  });
  cabinet.add(bulbs);

  // ---- the digital scoreboard ----
  const ledCanvas = document.createElement("canvas");
  ledCanvas.width = 1152;
  ledCanvas.height = 384;
  const ledTexture = keep(new THREE.CanvasTexture(ledCanvas));
  ledTexture.colorSpace = THREE.SRGBColorSpace;
  ledTexture.anisotropy = 4;
  box(6.15, 2.2, 0.16, gold, 0, 2.52, -2.66, -0.12);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(5.9, 1.967), new THREE.MeshBasicMaterial({ map: ledTexture, toneMapped: false }));
  screen.position.set(0, 2.53, -2.56);
  screen.rotation.x = -0.12;
  cabinet.add(screen);

  let shown = "";
  function setBoard(board: Board) {
    const key = JSON.stringify(board);
    if (key === shown) return;
    shown = key;
    const ctx = ledCanvas.getContext("2d")!;
    ctx.fillStyle = "#0c0506";
    ctx.fillRect(0, 0, ledCanvas.width, ledCanvas.height);
    ctx.font = '600 34px "JetBrains Mono", ui-monospace, monospace';
    ctx.textBaseline = "alphabetic";
    const cell = (label: string, text: string, x: number, y: number, height: number, color: string) => {
      ctx.fillStyle = "#d9c9a8";
      ctx.fillText(label, x, y);
      drawLed(ctx, text, x, y + 18, height, color);
    };
    const time = board.rush ? "#ffb52e" : LED_COLOR;
    cell(board.rush ? "TIME  X2!" : "TIME", board.time, 48, 56, 236, time);
    cell("SCORE", board.score, 452, 56, 166, LED_COLOR);
    cell("COMBO", board.combo, 452, 290, 62, "#4dff88");
    cell("HIGH SCORE", board.best, 752, 290, 62, "#ffb52e");
    ledTexture.needsUpdate = true;
  }

  // ---- the playfield ----
  const deck = new THREE.Group();
  deck.rotation.x = TILT;
  cabinet.add(deck);

  const plate = new THREE.Shape();
  const [halfW, halfD] = [DECK.width / 2 + 0.1, DECK.depth / 2];
  plate.moveTo(-halfW, -halfD).lineTo(halfW, -halfD).lineTo(halfW, halfD).lineTo(-halfW, halfD).closePath();
  const ringShape = new THREE.TorusGeometry(HOLE_RADIUS + 0.05, 0.1, 10, 40);
  const wellShape = new THREE.CylinderGeometry(HOLE_RADIUS, HOLE_RADIUS, 2.6, 32, 1, true);
  const wellMaterial = new THREE.MeshStandardMaterial({ color: "#1a0f24", side: THREE.BackSide, roughness: 1 });
  const targetShape = new THREE.CylinderGeometry(HOLE_RADIUS + 0.1, HOLE_RADIUS + 0.1, 1.7, 12);
  const targetMaterial = new THREE.MeshBasicMaterial({ visible: false });
  const targets: THREE.Mesh[] = [];
  const rings: THREE.MeshStandardMaterial[] = [];
  for (let i = 0; i < HOLES; i++) {
    const spot = holeAt(i);
    // The plate is drawn flat and then laid down, which flips z.
    plate.holes.push(new THREE.Path().absarc(spot.x, -spot.z, HOLE_RADIUS, 0, Math.PI * 2, true));
    const ringMaterial = paint("#ffc22e", { emissive: "#ff7a1a", emissiveIntensity: 0.05, roughness: 0.3 });
    rings.push(ringMaterial);
    const rim = new THREE.Mesh(ringShape, ringMaterial);
    rim.rotation.x = Math.PI / 2;
    rim.position.copy(spot).setY(0.02);
    rim.receiveShadow = true;
    const well = new THREE.Mesh(wellShape, wellMaterial);
    well.position.copy(spot).setY(-1.35);
    const target = new THREE.Mesh(targetShape, targetMaterial);
    target.position.copy(spot).setY(0.65);
    targets.push(target);
    deck.add(rim, well, target);
  }
  const pit = new THREE.Mesh(new THREE.PlaneGeometry(DECK.width, DECK.depth), wellMaterial.clone());
  pit.material.side = THREE.FrontSide;
  pit.rotation.x = -Math.PI / 2;
  pit.position.y = -2.64;
  deck.add(pit);
  const plateShape = new THREE.ExtrudeGeometry(plate, { depth: DECK.thickness, bevelEnabled: false, curveSegments: 32 });
  const deckTexture = keep(canvasTexture(1024, 1024, deckArt));
  deckTexture.repeat.set(1 / DECK.width, 1 / DECK.depth);
  deckTexture.offset.set(0.5, 0.5);
  const plateMesh = new THREE.Mesh(plateShape, [new THREE.MeshStandardMaterial({ map: deckTexture, roughness: 0.75 }), dark]);
  plateMesh.rotation.x = -Math.PI / 2;
  plateMesh.position.y = -DECK.thickness;
  plateMesh.receiveShadow = true;
  deck.add(plateMesh);

  // ---- plushies ----
  const factory = createPlushFactory();
  const heads: Partial<Record<Kind, PlushHead>>[] = Array.from({ length: HOLES }, () => ({}));
  const showing: (PlushHead | null)[] = Array(HOLES).fill(null);
  const shake: number[] = Array(HOLES).fill(0);
  const turned: number[] = Array(HOLES).fill(0);
  const height: number[] = Array(HOLES).fill(DOWN);

  function headFor(hole: number, kind: Kind) {
    let head = heads[hole][kind];
    if (!head) {
      head = factory.make(kind);
      head.group.visible = false;
      deck.add(head.group);
      heads[hole][kind] = head;
    }
    return head;
  }

  function placeHead(hole: number, slot: Slot | null, dt: number, time: number) {
    const head = slot ? headFor(hole, slot.kind) : null;
    if (showing[hole] !== head) {
      if (showing[hole]) showing[hole].group.visible = false;
      showing[hole] = head;
      height[hole] = DOWN;
    }
    shake[hole] = Math.max(0, shake[hole] - dt * 4);
    rings[hole].emissiveIntensity = THREE.MathUtils.damp(rings[hole].emissiveIntensity, slot?.state === "up" ? 1.1 : 0.05, 14, dt);
    if (!slot || !head) return;
    const { group } = head;
    const spot = holeAt(hole);
    let y = UP;
    let squash = 1;
    if (slot.state === "up") {
      const rise = Math.min(1, slot.age / RISE_SECONDS);
      const fall = Math.min(1, Math.max(0, (slot.stay - slot.age) / 0.16));
      y = THREE.MathUtils.lerp(DOWN, UP, Math.min(easeOutBack(rise), fall));
      squash = 1 + Math.sin(rise * Math.PI) * 0.12 - shake[hole] * 0.25;
    } else {
      // Flat as a pancake, then down the hole.
      const t = slot.age / 0.38;
      squash = t < 0.5 ? 0.42 + 0.1 * Math.sin(t * 20) : 0.55;
      y = t < 0.5 ? 0.25 : THREE.MathUtils.lerp(0.25, DOWN, (t - 0.5) * 2);
    }
    height[hole] = y;
    group.visible = true;
    group.position.set(spot.x + Math.sin(time * 60) * shake[hole] * 0.06, y, spot.z);
    group.scale.set(1 + (1 - squash) * 0.45, squash, 1 + (1 - squash) * 0.45);
    // Lean back to face the player.
    // Its eyes follow the mallet, and now and then it twitches.
    const watch = mallet.visible ? THREE.MathUtils.clamp((malletGoal.x - spot.x) * 0.16, -0.5, 0.5) : Math.sin(time * 2.1 + hole) * 0.16;
    turned[hole] = THREE.MathUtils.damp(turned[hole], watch, 9, dt);
    const twitch = time && Math.sin(time * 1.7 + hole * 2.4) > 0.93 ? Math.sin(time * 70) * 0.05 : 0;
    const dizzy = slot.state === "hit" ? Math.sin(slot.age * 45) * 0.14 : 0;
    group.rotation.set(-TILT - 0.28 - (1 - Math.min(1, slot.age / 0.22)) * 0.3, turned[hole] - spot.x * 0.05, Math.sin(time * 3 + hole * 2) * 0.05 + twitch + dizzy);
    const hurt = slot.state === "hit";
    head.eyes.visible = !hurt;
    head.hurt.visible = hurt;
  }

  // ---- the mallet ----
  const mallet = new THREE.Group();
  const arm = new THREE.Group(); // turns at the end of the handle
  const red = paint("#e3262f", { roughness: 0.35 });
  const malletHead = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.86, 24), red);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2, 12), gold);
  handle.rotation.z = Math.PI / 2;
  handle.position.x = -1.1;
  malletHead.position.x = -2.2;
  for (const y of [-0.38, 0.38]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.14, 24), gold);
    band.position.set(-2.2, y, 0);
    arm.add(band);
  }
  arm.add(malletHead, handle);
  arm.traverse((o) => (o.castShadow = true));
  arm.position.x = 2.2;
  mallet.add(arm);
  mallet.rotation.y = -0.75; // the handle comes from the player's right hand
  mallet.visible = false;
  deck.add(mallet);
  let swing = 1; // 0 to 1 through a swing
  let hovering = false;
  const malletGoal = new THREE.Vector3();

  function moveMallet(dt: number) {
    if (swing < 1) swing = Math.min(1, swing + dt / SWING_SECONDS);
    const down = swing < 0.25 ? swing / 0.25 : 1 - (swing - 0.25) / 0.75;
    arm.rotation.z = THREE.MathUtils.lerp(-0.75, 0.04, down);
    if (swing === 1) {
      if (!hovering) mallet.visible = false;
      else mallet.position.lerp(malletGoal, 1 - Math.exp(-dt * 30));
    }
  }

  // ---- stuffing that flies out, and points that float up ----
  const FLUFF = 48;
  const fluff = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.1, 1), paint("#fff8ea", { roughness: 1 }), FLUFF);
  fluff.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  fluff.frustumCulled = false;
  deck.add(fluff);
  const bits = Array.from({ length: FLUFF }, () => ({ at: new THREE.Vector3(), speed: new THREE.Vector3(), life: 0 }));
  const matrix = new THREE.Matrix4();
  let nextBit = 0;
  function burst(at: THREE.Vector3, count: number, color: string) {
    if (calm) count = Math.ceil(count / 4);
    for (let i = 0; i < count; i++) {
      const bit = bits[nextBit];
      const a = Math.random() * Math.PI * 2;
      bit.at.copy(at);
      bit.speed.set(Math.cos(a) * (1 + Math.random() * 2), 2.5 + Math.random() * 2.5, Math.sin(a) * (1 + Math.random() * 2));
      bit.life = 0.5 + Math.random() * 0.3;
      fluff.setColorAt(nextBit, new THREE.Color(color));
      nextBit = (nextBit + 1) % FLUFF;
    }
    if (fluff.instanceColor) fluff.instanceColor.needsUpdate = true;
  }
  function moveFluff(dt: number) {
    bits.forEach((bit, i) => {
      if (bit.life > 0) {
        bit.life -= dt;
        bit.speed.y -= 11 * dt;
        bit.at.addScaledVector(bit.speed, dt);
      }
      const s = Math.max(0, Math.min(1, bit.life * 3));
      fluff.setMatrixAt(i, matrix.makeScale(s, s, s).setPosition(bit.at));
    });
    fluff.instanceMatrix.needsUpdate = true;
  }

  const labels = new Map<string, THREE.SpriteMaterial>();
  const pops = Array.from({ length: 6 }, () => {
    const sprite = new THREE.Sprite();
    sprite.visible = false;
    sprite.renderOrder = 10;
    deck.add(sprite);
    return { sprite, life: 0 };
  });
  let nextPop = 0;
  function pop(at: THREE.Vector3, text: string, color: string) {
    const key = text + color;
    let material = labels.get(key);
    if (!material) {
      const map = canvasTexture(256, 96, (ctx) => {
        ctx.font = '76px "Bebas Neue", Impact, sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineJoin = "round";
        ctx.lineWidth = 12;
        ctx.strokeStyle = "#1d0f2b";
        ctx.strokeText(text, 128, 52);
        ctx.fillStyle = color;
        ctx.fillText(text, 128, 52);
      });
      material = new THREE.SpriteMaterial({ map, depthTest: false, toneMapped: false, transparent: true, fog: false });
      labels.set(key, material);
    }
    const item = pops[nextPop];
    nextPop = (nextPop + 1) % pops.length;
    item.sprite.material = material;
    item.sprite.position.copy(at);
    item.life = 0.7;
  }
  function movePops(dt: number) {
    for (const { sprite, life } of pops) {
      sprite.visible = life > 0;
      if (life <= 0) continue;
      sprite.position.y += dt * 1.3;
      const s = Math.min(1, (0.7 - life) * 12) * Math.min(1, life * 5);
      sprite.scale.set(1.9 * s, 0.71 * s, 1);
    }
    for (const item of pops) item.life -= dt;
  }

  // What the player sees for each kind of whack.
  function strike(hole: number, text: string, color: string, landed: boolean) {
    const at = holeAt(hole);
    const top = landed ? 0.95 : 0.5;
    mallet.position.set(at.x, top, at.z);
    malletGoal.copy(mallet.position);
    mallet.visible = true;
    swing = 0;
    if (landed) {
      shake[hole] = 1;
      burst(new THREE.Vector3(at.x, 0.8, at.z), 9, color === "#ff5a4a" ? "#ff8a7a" : "#fff8ea");
    }
    if (text) pop(new THREE.Vector3(at.x, 1.5, at.z), text, color);
    if (landed && !calm) bump = 1;
  }

  // ---- pointing ----
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const deckPlane = new THREE.Plane();
  const point = new THREE.Vector3();
  function aim(clientX: number, clientY: number) {
    const rect = canvas.getBoundingClientRect();
    pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, 1 - ((clientY - rect.top) / rect.height) * 2);
    ray.setFromCamera(pointer, camera);
  }
  const onDeck = () => {
    deckPlane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0).transformDirection(deck.matrixWorld), deck.getWorldPosition(new THREE.Vector3()));
    return ray.ray.intersectPlane(deckPlane, point) ? deck.worldToLocal(point) : null;
  };
  // The hole under a tap, or -1 off the playfield. A head that's up wins over
  // an empty hole behind it, and a near miss counts: fingers are wide.
  function holeUnder(clientX: number, clientY: number): number {
    aim(clientX, clientY);
    const through = ray.intersectObjects(targets).map((hit) => targets.indexOf(hit.object as THREE.Mesh));
    const up = through.find((i) => height[i] > -0.5);
    if (up !== undefined) return up;
    if (through.length) return through[0];
    const spot = onDeck();
    if (!spot || Math.abs(spot.x) > halfW || Math.abs(spot.z) > halfD) return -1;
    const near = targets.map((t, i) => ({ i, away: Math.hypot(t.position.x - spot.x, t.position.z - spot.z) }));
    return near.sort((a, b) => a.away - b.away)[0].i;
  }
  function hover(clientX: number, clientY: number) {
    aim(clientX, clientY);
    const spot = onDeck();
    hovering = !!spot && Math.abs(spot.x) < halfW + 0.6 && Math.abs(spot.z) < halfD + 1;
    if (!hovering || !spot) return;
    malletGoal.set(spot.x + 0.35, 1.5, spot.z + 0.5);
    if (!mallet.visible) mallet.position.copy(malletGoal);
    mallet.visible = true;
  }
  const leave = () => (hovering = false);

  // ---- camera ----
  const look = new THREE.Vector3(0, 1.1, -0.2);
  const from = new THREE.Vector3(0, 0.72, 1).normalize();
  // What has to stay on screen, whatever its shape.
  const corners = [-3.5, 3.5].flatMap((x) => [new THREE.Vector3(x, 5.6, -2), new THREE.Vector3(x, 5.6, -3.4), new THREE.Vector3(x, -1.5, 3.55), new THREE.Vector3(x, -0.7, 3.55)]);
  let distance = 18;
  let sharpness = isHandheld() ? 1.5 : 2; // most pixels drawn per CSS pixel
  let bump = 0;
  function aimCamera(away: number) {
    camera.position.copy(look).addScaledVector(from, away);
    camera.lookAt(look);
    camera.updateMatrixWorld();
  }
  function resize(width: number, height: number) {
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, sharpness));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    let [near, far] = [8, 60];
    for (let i = 0; i < 20; i++) {
      distance = (near + far) / 2;
      aimCamera(distance);
      const fits = corners.every((c) => {
        const p = c.clone().project(camera);
        return Math.abs(p.x) < 0.985 && Math.abs(p.y) < 0.97;
      });
      if (fits) far = distance;
      else near = distance;
    }
    distance = far;
    // The view sits in the middle of the height that's left over.
    const ys = corners.map((c) => c.clone().project(camera).y);
    camera.setViewOffset(width, height, 0, (-(Math.max(...ys) + Math.min(...ys)) / 4) * height, width, height);
  }

  // For a phone that can't keep up: fewer pixels. False when that's used up.
  function soften() {
    if (sharpness <= 1) return false;
    sharpness -= 0.5;
    resize(canvas.clientWidth, canvas.clientHeight);
    return true;
  }

  // Small pictures of each plushie, for the score sheet. Taken with the same
  // renderer before the game first shows.
  function portraits(): Record<Kind, string> {
    const studio = new THREE.Scene();
    studio.add(new THREE.HemisphereLight("#fff3e0", "#6a4a80", 2.2));
    const key = new THREE.DirectionalLight("#ffffff", 2.4);
    key.position.set(-2, 3, 4);
    studio.add(key);
    const lens = new THREE.PerspectiveCamera(24, 1, 0.1, 20);
    lens.position.set(0, 0.35, 5.4);
    lens.lookAt(0, 0.13, 0);
    renderer.setPixelRatio(1);
    renderer.setSize(112, 112, false);
    const pictures = {} as Record<Kind, string>;
    for (const kind of KINDS) {
      const { group } = factory.make(kind);
      group.rotation.y = -0.28;
      studio.add(group);
      renderer.render(studio, lens);
      pictures[kind] = canvas.toDataURL();
      studio.remove(group);
    }
    return pictures;
  }

  let clock = 0;
  let bulbStep = -1;
  function render(slots: (Slot | null)[], dt: number) {
    clock += dt;
    slots.forEach((slot, i) => placeHead(i, slot, dt, calm ? 0 : clock));
    moveMallet(dt);
    moveFluff(dt);
    movePops(dt);
    const now = calm ? 0 : Math.floor(clock * 6);
    if (now !== bulbStep) {
      bulbStep = now;
      bulbSpots.forEach((_, i) => bulbs.setColorAt(i, (i + now) % 3 ? bulbOff : bulbOn));
      bulbs.instanceColor!.needsUpdate = true;
    }
    // The marquee's tube is on its way out.
    const dim = !calm && Math.sin(clock * 0.8) > 0.9 && Math.sin(clock * 43) > 0.1;
    marqueeMaterial.color.setScalar(dim ? 0.45 : 1);
    bump = Math.max(0, bump - dt * 7);
    aimCamera(distance - bump * 0.12);
    renderer.render(scene, camera);
  }

  function dispose() {
    factory.dispose();
    scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose();
      for (const material of [object.material].flat()) material.dispose();
    });
    for (const material of labels.values()) {
      material.map?.dispose();
      material.dispose();
    }
    for (const texture of textures) texture.dispose();
    renderer.dispose();
  }

  return { render, resize, setBoard, strike, holeUnder, hover, leave, soften, portraits, dispose };
}
