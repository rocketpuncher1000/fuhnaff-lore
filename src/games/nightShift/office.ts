// The security office the jumpscares happen in: a desk, two doorways in the far
// wall and the halls behind them. The camera sits at the desk, facing -z.
import * as THREE from "three";
import { Pile, ball, block, ring, tube, type Vec } from "../three/pile";
import { canvasTexture } from "../three/stage";

export const DOOR_X = 1.55; // how far the doorways are from the middle
export const WALL_Z = -2.4;
const DOOR = { half: 0.72, high: 2.5 };
const HIGH = 3;

export function buildOffice(scene: THREE.Scene) {
  const matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  const shiny = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.45 });
  const walls = new Pile();
  const metal = new Pile();
  const box = (pile: Pile, color: string, [x, y, z]: Vec, size: Vec, turn: Vec = [0, 0, 0]) => pile.add(block(), color, { at: [x, y, z], size, turn });

  // The far wall, in pieces round the doorways: dull paint over a tiled skirt.
  const inner = DOOR_X - DOOR.half;
  const outer = DOOR_X + DOOR.half;
  for (const [x, w] of [[0, inner * 2], [outer + 0.7, 1.4], [-outer - 0.7, 1.4]]) {
    box(walls, "#4b5250", [x, HIGH / 2, WALL_Z - 0.1], [w, HIGH, 0.2]);
    box(walls, "#3a2b2c", [x, 0.5, WALL_Z + 0.01], [w, 1, 0.03]);
    box(walls, "#8a7a4c", [x, 1.02, WALL_Z + 0.02], [w, 0.05, 0.05]);
  }
  for (const side of [1, -1]) {
    const x = side * DOOR_X;
    box(walls, "#4b5250", [x, (DOOR.high + HIGH) / 2, WALL_Z - 0.1], [DOOR.half * 2, HIGH - DOOR.high, 0.2]);
    for (const edge of [1, -1]) box(metal, "#5c5f63", [x + edge * DOOR.half, DOOR.high / 2, WALL_Z - 0.06], [0.1, DOOR.high, 0.34]);
    box(metal, "#5c5f63", [x, DOOR.high, WALL_Z - 0.06], [DOOR.half * 2 + 0.1, 0.1, 0.34]);
    for (let i = 0; i < 9; i++) box(walls, i % 2 ? "#15130f" : "#a9822a", [x - DOOR.half + 0.08 + i * 0.16, DOOR.high + 0.1, WALL_Z + 0.03], [0.16, 0.09, 0.04]);
    // Door buttons.
    box(metal, "#33363a", [side * (inner - 0.2), 1.35, WALL_Z + 0.04], [0.16, 0.3, 0.06]);
    box(walls, "#7b231d", [side * (inner - 0.2), 1.42, WALL_Z + 0.08], [0.09, 0.08, 0.04]);
    box(walls, "#9a947e", [side * (inner - 0.2), 1.28, WALL_Z + 0.08], [0.09, 0.08, 0.04]);
    // The hall: long enough to run down.
    for (const edge of [1, -1]) {
      box(walls, "#3b4042", [x + edge * 1.0, HIGH / 2, WALL_Z - 6.2], [0.1, HIGH, 12]);
      box(walls, "#2c2224", [x + edge * 0.96, 0.5, WALL_Z - 6.2], [0.06, 1, 12]);
    }
    box(walls, "#191a1c", [x, HIGH / 2, WALL_Z - 12.2], [2, HIGH, 0.1]);
    box(walls, "#1b1c1f", [x, HIGH, WALL_Z - 6.2], [2, 0.1, 12]);
    // Side walls of the office.
    box(walls, "#434947", [side * 3.6, HIGH / 2, 0.5], [0.1, HIGH, 6]);
    for (let i = 0; i < 2; i++) metal.add(tube(1, 12), "#6a5f52", { at: [side * 3.4, 2.5 - i * 0.2, 0.5], turn: [Math.PI / 2, 0, 0], size: [0.07, 6, 0.07] });
  }
  box(walls, "#1d1f20", [0, HIGH, 0.5], [7.3, 0.1, 6]);
  for (let i = 0; i < 3; i++) metal.add(tube(1, 10), ["#6a5f52", "#54585c", "#5d3a2c"][i], { at: [0, 2.72 - i * 0.13, WALL_Z + 0.12], turn: [0, 0, Math.PI / 2], size: [0.045, 7.2, 0.045] });

  // Worn tiles underfoot.
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 18),
    new THREE.MeshStandardMaterial({
      roughness: 0.5,
      map: canvasTexture(512, 1152, (ctx) => {
        for (let y = 0; y < 36; y++) {
          for (let x = 0; x < 16; x++) {
            const tone = ((x * 7 + y * 13) % 5) * 3;
            ctx.fillStyle = (x + y) % 2 ? `rgb(${58 + tone},${56 + tone},${52 + tone})` : `rgb(${26 + tone},${30 + tone},${34 + tone})`;
            ctx.fillRect(x * 32, y * 32, 31, 31);
          }
        }
      }),
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, -5.5);
  floor.receiveShadow = true;
  scene.add(floor);

  // On the wall between the doors: the rota, and a clock that stopped.
  const rota = new THREE.Mesh(
    new THREE.PlaneGeometry(0.72, 0.9),
    new THREE.MeshStandardMaterial({
      roughness: 0.95,
      map: canvasTexture(288, 360, (ctx) => {
        ctx.fillStyle = "#a89a78";
        ctx.fillRect(0, 0, 288, 360);
        ctx.fillStyle = "#3a2420";
        ctx.font = "bold 30px monospace";
        ctx.fillText("NIGHT SHIFT", 44, 46);
        ctx.font = "20px monospace";
        ["WICK", "OTIS", "THIMBLE", "TALLY"].forEach((name, i) => {
          ctx.fillText(name, 26, 104 + i * 52);
          for (let j = 0; j < 5; j++) {
            ctx.strokeRect(128 + j * 29, 84 + i * 52, 24, 28);
            if ((i * 3 + j * 5) % 4) ctx.fillText("x", 134 + j * 29, 104 + i * 52);
          }
        });
        ctx.fillRect(26, 300, 236, 24); // a name blacked out
      }),
    })
  );
  rota.position.set(-0.3, 1.66, WALL_Z + 0.03);
  rota.rotation.z = 0.03;
  rota.receiveShadow = true;
  scene.add(rota);
  metal.add(ring(0.1), "#54585c", { at: [0.42, 2.1, WALL_Z + 0.05], size: [0.19, 0.19, 0.19] });
  walls.add(tube(1, 28), "#b3a98d", { at: [0.42, 2.1, WALL_Z + 0.03], turn: [Math.PI / 2, 0, 0], size: [0.18, 0.03, 0.18] });
  box(walls, "#15130f", [0.42, 2.16, WALL_Z + 0.06], [0.014, 0.13, 0.01]);
  box(walls, "#15130f", [0.46, 2.1, WALL_Z + 0.06], [0.09, 0.014, 0.01]);

  // The desk, with what a night guard leaves on it.
  box(walls, "#4a3526", [0, 0.74, 1.05], [2.9, 0.07, 0.8]);
  box(walls, "#2f2219", [0, 0.37, 0.72], [2.8, 0.7, 0.05]);
  for (const [x, turn, w] of [[-1.02, 0.42, 0.56], [1.05, -0.38, 0.5]]) {
    box(walls, "#55534a", [x, 1.02, 0.95], [w, w * 0.82, 0.42], [0, turn, 0]);
    box(walls, "#3b3a34", [x, 0.8, 0.95], [w * 0.5, 0.06, 0.3], [0, turn, 0]);
  }
  metal.add(tube(0.9, 16), "#8f8a7c", { at: [0.42, 0.84, 0.95], size: [0.045, 0.12, 0.045] });
  // A fan.
  metal.add(tube(0.8, 18), "#3d4043", { at: [-0.42, 0.79, 0.86], size: [0.11, 0.04, 0.11] }).add(tube(1, 10), "#54585c", { at: [-0.42, 0.9, 0.86], size: [0.015, 0.22, 0.015] });
  for (let i = 0; i < 4; i++) metal.add(ring(0.03), "#777b80", { at: [-0.42, 1.06, 0.92], size: 0.05 + i * 0.036 });
  for (let i = 0; i < 4; i++) metal.add(ball(10, 6), "#54585c", { at: [-0.42 + Math.cos(i * 1.57) * 0.07, 1.06 + Math.sin(i * 1.57) * 0.07, 0.9], turn: [0.3, 0, i * 1.57], size: [0.07, 0.035, 0.008] });

  for (const [pile, material] of [[walls, matte], [metal, shiny]] as const) {
    const made = new THREE.Mesh(pile.merge(), material);
    made.castShadow = made.receiveShadow = true;
    scene.add(made);
  }
  // Screens nobody is watching.
  for (const [x, turn, w] of [[-1.02, 0.42, 0.56], [1.05, -0.38, 0.5]]) {
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.8, w * 0.62), new THREE.MeshBasicMaterial({ color: "#152b2a" }));
    screen.position.set(x + Math.sin(turn) * 0.215, 1.03, 0.95 + Math.cos(turn) * 0.215);
    screen.rotation.y = turn;
    scene.add(screen);
  }
}
