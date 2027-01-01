// Pizza Box Tower in 3D: a tower of boxes growing from a table outside Freddy's
// into the night sky.
import * as THREE from "three";
import type { Phase } from "../arcade/useArcade";
import { canvasTexture, createBits, createStage } from "../three/stage";
import { Pile, ball, block, tube } from "../three/pile";
import { createPlushFactory } from "../whack/plush";
import { BOX_HEIGHT, FULL, HANG, type Box, type Game, type Landing } from "./engine";

const LID_TILE = 1 / FULL;

function lidArt(ctx: CanvasRenderingContext2D) {
  const s = ctx.canvas.width;
  ctx.fillStyle = "#e9d3a8";
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = "#b8251d";
  ctx.lineWidth = s * 0.03;
  ctx.strokeRect(s * 0.06, s * 0.06, s * 0.88, s * 0.88);
  ctx.fillStyle = "#b8251d";
  for (let i = 0; i < 12; i++) for (const y of [0.11, 0.85]) if (i % 2) ctx.fillRect(s * (0.11 + i * 0.065), s * y, s * 0.065, s * 0.04);
  // Freddy.
  const dot = (x: number, y: number, rx: number, ry: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(s * x, s * y, s * rx, s * ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  const fur = "#7a4522";
  for (const x of [0.33, 0.67]) {
    dot(x, 0.37, 0.07, 0.07, fur);
    dot(x, 0.37, 0.04, 0.04, "#b98a58");
  }
  dot(0.5, 0.47, 0.2, 0.18, fur);
  for (const x of [0.45, 0.55]) dot(x, 0.55, 0.075, 0.055, "#b98a58");
  dot(0.5, 0.515, 0.035, 0.025, "#1b1820");
  for (const x of [0.42, 0.58]) {
    dot(x, 0.45, 0.035, 0.038, "#fff");
    dot(x, 0.455, 0.018, 0.022, "#2f6fb0");
  }
  ctx.fillStyle = "#1b1820";
  ctx.fillRect(s * 0.38, s * 0.29, s * 0.24, s * 0.025);
  ctx.fillRect(s * 0.43, s * 0.19, s * 0.14, s * 0.11);
  ctx.fillStyle = "#b8251d";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `${s * 0.13}px "Bebas Neue", Impact, sans-serif`;
  ctx.fillText("FREDDY'S PIZZA", s * 0.5, s * 0.75);
}

function sideArt(ctx: CanvasRenderingContext2D) {
  const { width: w, height: h } = ctx.canvas;
  ctx.fillStyle = "#d9bd88";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#c9a970";
  ctx.fillRect(0, h * 0.5, w, h * 0.5);
  ctx.fillStyle = "#7d5f35";
  ctx.fillRect(0, h * 0.47, w, h * 0.05);
  ctx.fillStyle = "#b8251d";
  ctx.fillRect(0, h * 0.16, w, h * 0.12);
}

// The sky from the car park to space, by how many boxes are up.
const SKY: [boxes: number, color: string][] = [
  [0, "#171528"],
  [14, "#221c3d"],
  [30, "#151d3f"],
  [50, "#0a0f29"],
  [80, "#05060f"],
];

export function createScene(canvas: HTMLCanvasElement, { calm }: { calm: boolean }) {
  const stage = createStage(canvas);
  const { scene, camera, renderer } = stage;
  const sky = new THREE.Color(SKY[0][1]);
  scene.background = sky;
  scene.add(new THREE.HemisphereLight("#c9cbe8", "#241b36", 1.05));
  const lamp = stage.lamp("#ffd9a0", 2.9, [5, 12, 3], 7);

  const lid = canvasTexture(512, 512, lidArt);
  lid.wrapS = lid.wrapT = THREE.RepeatWrapping;
  document.fonts
    ?.load('40px "Bebas Neue"')
    .then(() => {
      lidArt((lid.image as HTMLCanvasElement).getContext("2d")!);
      lid.needsUpdate = true;
    })
    .catch(() => {});
  const side = canvasTexture(16, 64, sideArt);
  const lidMaterial = new THREE.MeshStandardMaterial({ map: lid, roughness: 0.85 });
  const sideMaterial = new THREE.MeshStandardMaterial({ map: side, roughness: 0.9 });
  const materials = [sideMaterial, sideMaterial, lidMaterial, sideMaterial, sideMaterial, sideMaterial];

  // A box whose lid picture stays where it was printed when the box is cut.
  function boxShape({ w, d, x, z, printX, printZ }: Box) {
    const shape = new THREE.BoxGeometry(w - 0.03, BOX_HEIGHT - 0.03, d - 0.03);
    const { position, uv, normal } = shape.attributes;
    for (let i = 0; i < position.count; i++) {
      if (normal.getY(i) < 0.5) continue;
      uv.setXY(i, 0.5 + (position.getX(i) + x - printX) * LID_TILE, 0.5 - (position.getZ(i) + z - printZ) * LID_TILE);
    }
    return shape;
  }
  function boxMesh(box: Box, y: number) {
    const mesh = new THREE.Mesh(boxShape(box), materials);
    mesh.position.set(box.x, y, box.z);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  }
  const levelY = (i: number) => i * BOX_HEIGHT + BOX_HEIGHT / 2;

  // ---- the table, the car park and the crowd ----
  const painted = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
  const table = new Pile()
    .add(tube(1, 40), "#f3ead8", { at: [0, -0.15, 0], size: [3.6, 0.3, 3.6] })
    .add(tube(1.02, 40), "#b8251d", { at: [0, -0.2, 0], size: [3.64, 0.2, 3.64] })
    .add(tube(), "#4a4450", { at: [0, -2.2, 0], size: [0.3, 4, 0.3] })
    .add(tube(0.3), "#4a4450", { at: [0, -4, 0], size: [1.7, 0.5, 1.7] });
  const building = new Pile()
    .add(block(), "#5a2f2b", { at: [0, 0, 0], size: [15, 7, 4] })
    .add(block(), "#8f8778", { at: [0, 3.7, 0.2], size: [15.6, 0.6, 4.6] })
    .add(block(), "#2b1f2e", { at: [0, -1.7, 2.02], size: [2.2, 3.6, 0.1] });
  // Boarded up, but someone left the lights on.
  for (const [x, turn] of [[-5, 0.12], [2.6, -0.2], [5, 0.3]]) building.add(block(), "#4a3a2a", { at: [x, -0.4, 2.14], turn: [0, 0, turn], size: [1.9, 0.3, 0.06] });
  for (const [pile, x, y, z, turn] of [[table, 0, 0, 0, 0], [building, -9, -0.8, -9, Math.PI / 4]] as const) {
    const mesh = new THREE.Mesh(pile.merge(), painted);
    mesh.position.set(x, y, z);
    mesh.rotation.y = turn;
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  }
  const windows = [-5, -2.6, 2.6, 5].map((x) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2, 0.1), new THREE.MeshBasicMaterial({ color: "#c98f3c" }));
    // Out from the front of the building, which is turned 45 degrees.
    mesh.position.set(-9 + (x + 2.04) * Math.SQRT1_2, -1.2, -9 + (2.04 - x) * Math.SQRT1_2);
    mesh.rotation.y = Math.PI / 4;
    scene.add(mesh);
    return mesh;
  });
  const sign = canvasTexture(512, 128, (ctx) => {
    ctx.fillStyle = "#5a1f86";
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = "#ffd23e";
    ctx.font = 'bold 68px "Special Elite", Georgia, serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Freddy's", 256, 70);
  });
  const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.75), new THREE.MeshBasicMaterial({ map: sign, toneMapped: false }));
  signMesh.position.set(-9 + 1.7, 4.2, -9 + 1.7);
  signMesh.rotation.y = Math.PI / 4;
  scene.add(signMesh);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 40), new THREE.MeshStandardMaterial({ color: "#26222f", roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -4.3;
  ground.receiveShadow = true;
  scene.add(ground);

  const factory = createPlushFactory();
  const crowd = (["bonnie", "chica", "foxy"] as const).map((kind, i) => {
    const { group } = factory.make(kind);
    const a = [1.15, 0.1, -0.55][i];
    group.position.set(Math.cos(a) * 3, 0.78, Math.sin(a) * 3);
    group.scale.setScalar(0.8);
    group.rotation.y = Math.PI / 2 - a;
    scene.add(group);
    return group;
  });

  // ---- clouds, then stars ----
  const clouds = new Pile();
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4;
    const far = 8 + (i % 4) * 2;
    const [x, y, z] = [Math.cos(a) * far - 3, 9 + i * 1.3, Math.sin(a) * far - 3];
    if (x + z > 2) continue; // nothing between the camera and the tower
    for (const [dx, r] of [[-1.1, 0.7], [0, 1], [1.2, 0.65]]) clouds.add(ball(12, 8), "#6d6788", { at: [x + dx, y, z - dx], size: [r * 1.5, r * 0.7, r] });
  }
  const cloudMesh = new THREE.Mesh(clouds.merge(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, transparent: true, opacity: 0.85 }));
  scene.add(cloudMesh);
  const starSpots = new Float32Array(500 * 3);
  for (let i = 0; i < 500; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 26 + Math.random() * 14;
    starSpots.set([Math.cos(a) * r, 4 + Math.random() * 90, Math.sin(a) * r], i * 3);
  }
  const starShape = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(starSpots, 3));
  const stars = new THREE.Points(starShape, new THREE.PointsMaterial({ color: "#fff6d8", size: 0.16 }));
  scene.add(stars);

  // ---- what moves ----
  const bits = createBits(scene);
  const layers: THREE.Mesh[] = [];
  const pieces: { mesh: THREE.Mesh; speed: THREE.Vector3; spin: THREE.Vector3 }[] = [];
  let loose: THREE.Mesh | null = null; // the box in the air
  let looseFor = -1;
  let current: Game | null = null;
  let missed = false;
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ color: "#ffe28a", transparent: true, opacity: 0, toneMapped: false, depthWrite: false })
  );
  glow.rotation.x = -Math.PI / 2;
  scene.add(glow);
  let shine = 0;
  let settle = 1; // 0 as a box lands, 1 once it lies still
  let jolt = 0;

  function remove(mesh: THREE.Mesh) {
    scene.remove(mesh);
    mesh.geometry.dispose();
  }
  function clear() {
    for (const mesh of [...layers, ...pieces.map((p) => p.mesh), ...(loose ? [loose] : [])]) remove(mesh);
    layers.length = pieces.length = 0;
    loose = null;
    looseFor = -1;
    missed = false;
  }
  function fling(mesh: THREE.Mesh, x: number, z: number) {
    pieces.push({ mesh, speed: new THREE.Vector3(x * 2.2, 0, z * 2.2), spin: new THREE.Vector3(z * 2.5, 0, -x * 2.5) });
  }

  // Shows how a box landed.
  function landed(game: Game, landing: Landing) {
    const count = game.tower.length - 1;
    if (landing.type !== "miss" && !calm) {
      settle = 0;
      jolt = landing.type === "perfect" ? 0.5 : 1;
    }
    if (landing.type === "cut") {
      const { piece, axis, side } = landing;
      fling(boxMesh(piece, levelY(count)), axis === "x" ? side : 0, axis === "z" ? side : 0);
      // What was inside.
      bits.burst(piece.x, levelY(count), piece.z, calm ? 3 : 10, ["#ffcf4a", "#c8321f", "#ffcf4a", "#4f8a34"]);
    } else if (landing.type === "perfect") {
      const top = game.tower[count];
      shine = 1;
      glow.position.set(top.x, levelY(count) - BOX_HEIGHT / 2 + 0.02, top.z);
      glow.scale.set(top.w + 0.7, top.d + 0.7, 1);
    } else if (loose) {
      const top = game.tower[count];
      fling(loose, Math.sign(loose.position.x - top.x), Math.sign(loose.position.z - top.z));
      loose = null;
      missed = true;
    }
  }

  // ---- camera ----
  const from = new THREE.Vector3(1, 0.72, 1).normalize();
  const look = new THREE.Vector3(0, 1, 0);
  let near = 20; // far enough away to see a box slide
  let back = 1; // further out at the end, to see the whole tower
  function resize(width: number, height: number) {
    stage.resize(width, height);
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    near = Math.max(5.1 / (half * camera.aspect), 5.6 / half);
  }

  let clock = 0;
  function render(game: Game, dt: number, phase: Phase) {
    clock += dt;
    if (game !== current) {
      clear();
      current = game;
    }
    while (layers.length < game.tower.length) layers.push(boxMesh(game.tower[layers.length], levelY(layers.length)));
    const top = game.tower.length;

    if (looseFor !== top && !missed) {
      if (loose) remove(loose);
      loose = boxMesh(game.box, 0);
      looseFor = top;
    }
    if (loose) {
      loose.visible = phase !== "ready";
      loose.position.set(game.box.x, levelY(top) + (game.box.falling ? game.box.drop : HANG), game.box.z);
      // It leans into its slide, and stretches as it drops.
      const lean = calm || game.box.falling ? 0 : game.box.dir * 0.07;
      loose.rotation.set(game.box.axis === "z" ? lean : 0, 0, game.box.axis === "x" ? -lean : 0);
      loose.scale.y = game.box.falling && !calm ? 1 + Math.min(0.25, game.box.speed * 0.02) : 1;
    }
    for (let i = pieces.length - 1; i >= 0; i--) {
      const { mesh, speed, spin } = pieces[i];
      speed.y -= 20 * dt;
      mesh.position.addScaledVector(speed, dt);
      mesh.rotation.x += spin.x * dt;
      mesh.rotation.z += spin.z * dt;
      if (mesh.position.y > levelY(top) - 30) continue;
      remove(mesh);
      pieces.splice(i, 1);
    }
    bits.move(dt);
    // A new box squashes the top of the stack, which springs back.
    settle = Math.min(1, settle + dt * 2.6);
    const give = Math.exp(-settle * 5) * Math.cos(settle * 17) * (1 - settle) * 0.34;
    let sunk = 0;
    for (let i = Math.max(0, layers.length - 4); i < layers.length; i++) {
      const press = give * [0.25, 0.45, 0.7, 1][i - layers.length + 4];
      layers[i].scale.set(1 + press * 0.12, 1 - press, 1 + press * 0.12);
      layers[i].position.y = levelY(i) - sunk - (press * BOX_HEIGHT) / 2;
      sunk += press * BOX_HEIGHT;
    }
    jolt = Math.max(0, jolt - dt * 5);
    // Two windows with bad wiring.
    windows.forEach(({ material }, i) => {
      const out = !calm && i % 2 && Math.sin(clock * (0.9 + i * 0.3) + i) > 0.8 && Math.sin(clock * (37 + i * 5)) > 0;
      material.color.set(out ? "#3b2a17" : "#c98f3c");
    });
    shine = Math.max(0, shine - dt * 2.5);
    (glow.material as THREE.MeshBasicMaterial).opacity = shine * 0.9;
    crowd.forEach((head, i) => (head.rotation.z = calm ? 0 : Math.sin(clock * 2 + i * 2) * 0.08));

    const ended = phase === "ending" || phase === "done";
    const height = top * BOX_HEIGHT;
    const ease = 1 - Math.exp(-dt * (ended ? 2 : 4));
    look.y += ((ended ? height / 2 : height + 0.3) - look.y) * ease;
    back += ((ended ? Math.max(1, (height + 7) / 11) : 1) - back) * ease;
    camera.position.copy(look).addScaledVector(from, near * back);
    camera.position.y -= Math.sin(jolt * Math.PI) * 0.1;
    camera.lookAt(look);
    // The light and its shadow climb with the tower.
    lamp.position.set(5, look.y + 12, 3);
    lamp.target.position.set(0, look.y - 1, 0);

    const at = SKY.findIndex(([boxes]) => boxes > top - 1);
    const [[fromBoxes, a], [toBoxes, b]] = at > 0 ? [SKY[at - 1], SKY[at]] : at === 0 ? [SKY[0], SKY[1]] : [SKY[SKY.length - 2], SKY[SKY.length - 1]];
    const t = at < 0 ? 1 : THREE.MathUtils.clamp((top - 1 - fromBoxes) / (toBoxes - fromBoxes), 0, 1);
    sky.lerp(tint.set(a).lerp(tint2.set(b), t), ease);
    renderer.render(scene, camera);
  }
  const tint = new THREE.Color();
  const tint2 = new THREE.Color();

  function dispose() {
    factory.dispose();
    stage.dispose();
  }
  return { resize, soften: stage.soften, render, landed, dispose };
}
