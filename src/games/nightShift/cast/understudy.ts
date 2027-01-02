// The Understudy: a mascot head nobody finished. Plain muslin, tailor's chalk,
// pins, and a zip where a mouth was going to go. It never moves.
import * as THREE from "three";
import { canvasTexture } from "../../three/stage";
import { BRASS, DARK_STEEL, Pile, STEEL, at, ball, block, cord, near, ring, sculpt, spine, strut, tube, wobble, type Actor, type Kit } from "./parts";

const MUSLIN = "#8f8671";
const CHALK = new THREE.Color("#3f6f93");
const { smoothstep } = THREE.MathUtils;

export function buildUnderstudy(kit: Kit): Actor {
  const root = new THREE.Group();
  const head = new THREE.Group();
  head.position.set(0, 1.55, 0);
  head.scale.setScalar(0.4);
  root.add(head);

  // Where the zip runs, as a height across the face.
  const zip = (x: number) => -0.34 + x * x * 0.32 + 0.03 * Math.sin(x * 9);
  const gape = (x: number) => 0.115 * near(Math.abs(x - 0.12), 0.05, 0.4);
  const form = (p: THREE.Vector3) => {
    const front = smoothstep(p.z, 0.1, 1);
    let depth = 1 + wobble(p.x, p.y, p.z) * 0.012;
    for (const side of [1, -1]) depth -= 0.42 * near(Math.hypot(p.x - side * 0.36, (p.y - 0.2) * 0.9, p.z - 0.9), 0.14, 0.27); // no eyes yet
    depth += 0.14 * near(Math.hypot(p.x, (p.y + 0.26) * 1.3, p.z - 0.95), 0, 0.55); // stuffing for a muzzle
    depth -= 0.03 * near(Math.abs(p.x), 0, 0.03) * front; // seam
    return p.set(p.x * 0.8 * (1 - p.y * 0.08), p.y * 0.98, p.z * 0.78).multiplyScalar(depth);
  };
  const shape = sculpt(new THREE.SphereGeometry(1, 150, 110), form);
  const { position } = shape.attributes;
  const open = (i: number) => position.getZ(i) > 0.3 && Math.abs(position.getX(i)) < 0.62 && Math.abs(position.getY(i) - zip(position.getX(i))) < gape(position.getX(i));
  const faces = shape.index!.array;
  const kept: number[] = [];
  for (let i = 0; i < faces.length; i += 3) if (!open(faces[i]) || !open(faces[i + 1]) || !open(faces[i + 2])) kept.push(faces[i], faces[i + 1], faces[i + 2]);
  shape.setIndex(kept);
  kit.shell(shape, MUSLIN, head, (p, c) => {
    if (p.z > 0) {
      // Chalk marks: dashed rounds for eyes that were never cut to size, and a centre line.
      for (const side of [1, -1]) {
        const r = Math.hypot(p.x - side * 0.3, p.y - 0.2);
        const dash = Math.sin(Math.atan2(p.y - 0.2, p.x - side * 0.3) * 14) > -0.2;
        if (dash) c.lerp(CHALK, near(Math.abs(r - 0.34), 0.006, 0.016) * 0.9);
        c.multiplyScalar(1 - 0.85 * near(r, 0.12, 0.27));
      }
      if (Math.sin(p.y * 42) > 0) c.lerp(CHALK, near(Math.abs(p.x), 0.004, 0.014) * 0.8);
    }
    c.lerp(new THREE.Color("#5b4630"), smoothstep(wobble(p.x * 0.6 + 2, p.y * 0.5, p.z * 0.5), 0.35, 0.8) * 0.55); // damp
  }, [[0.52, 0.5, 0.35, 0.3], [-0.55, -0.45, 0.35, 0.28]]);

  // What's behind the muslin.
  const frame = new Pile();
  frame.add(ball(28, 20), "#101114", { at: [0, -0.05, -0.05], size: [0.55, 0.7, 0.3] });
  for (const side of [1, -1]) frame.add(ring(0.12), DARK_STEEL, { at: [side * 0.29, 0.2, 0.3], size: 0.17 });
  spine(frame, at(0, -1.7, -0.1), at(0, -0.8, -0.1), 0.16, 7);

  // The zip's teeth, and the pull.
  // Finds the point on the face at (x, y): guesses where on the ball it came
  // from, and corrects the guess by how far off it lands.
  const onFace = (x: number, y: number) => {
    const from = at(x / 0.8, y, 0);
    const p = at(0, 0, 0);
    for (let i = 0; i < 12; i++) {
      const out = Math.hypot(from.x, from.y);
      if (out > 0.985) from.multiplyScalar(0.985 / out);
      form(p.set(from.x, from.y, Math.sqrt(1 - from.x ** 2 - from.y ** 2)));
      from.x += (x - p.x) * 0.8;
      from.y += (y - p.y) * 0.8;
      from.z = 0;
    }
    return p.clone();
  };
  // The frame's teeth, just inside.
  for (let i = 0; i < 13; i++) {
    const x = -0.33 + i * 0.075;
    const { z } = onFace(x, zip(x) + gape(x) + 0.03);
    for (const up of [1, -1]) frame.add(block(), ["#8f8a78", "#5d5444", "#7d7664"][i % 3], { at: [x, zip(x) + up * 0.062, z - 0.1], turn: [0, x * 0.8, 0], size: [0.062, 0.115, 0.05] });
  }
  kit.mesh(frame, kit.metal, head);
  const metal = new Pile();
  for (let i = 0; i <= 62; i++) {
    const x = -0.6 + (i / 62) * 1.2;
    for (const up of [1, -1]) {
      const p = onFace(x, zip(x) + up * (gape(x) + 0.022));
      metal.add(block(), BRASS, { at: [p.x, p.y, p.z + 0.014], turn: [0, x * 0.8, 0], size: [0.012, 0.034, 0.03] });
    }
  }
  const pull = onFace(0.56, zip(0.56));
  metal.add(block(), STEEL, { at: [pull.x, pull.y, pull.z + 0.03], turn: [0, 0.5, 0], size: [0.06, 0.07, 0.03] }).add(tube(1, 4), STEEL, { at: [pull.x + 0.02, pull.y - 0.12, pull.z + 0.04], turn: [0.1, 0.5, 0.15], size: [0.03, 0.17, 0.012] });

  // Pins, all the way round where the face was being fitted.
  const beads = new Pile();
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const p = onFace(Math.cos(a) * (0.6 + 0.05 * Math.sin(i * 3)), 0.05 + Math.sin(a) * 0.74);
    const tip = p.clone().add(at(Math.cos(a) * 0.11, Math.sin(a) * 0.11, 0.11));
    strut(metal, p, tip, 0.005, "#d9dde2");
    beads.add(ball(10, 8), i % 7 === 3 ? "#a5322c" : "#d9d3c2", { at: [tip.x, tip.y, tip.z], size: 0.021 });
  }
  kit.mesh(metal, kit.metal, head);
  kit.mesh(beads, kit.gloss, head);

  // Three pinpricks at the bottom of each socket. They aren't eyes.
  const glow = new Pile();
  for (const side of [1, -1]) {
    for (let i = 0; i < 3; i++) {
      const p = onFace(side * 0.28 + Math.cos(i * 2.09 + 0.5) * 0.05, 0.19 + Math.sin(i * 2.09 + 0.5) * 0.05);
      glow.add(ball(8, 6), "#e8f4ff", { at: [p.x, p.y, p.z + 0.01], size: 0.014 });
    }
  }
  const lit = kit.lit(glow, head);

  // A tape measure round the neck, and the label.
  const tape = new Pile();
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    tape.add(block(), i % 4 ? "#b99b3d" : "#3a2d14", { at: [Math.cos(a) * 0.5, -0.98 + Math.sin(a * 2) * 0.02, Math.sin(a) * 0.45 - 0.05], turn: [0, -a, 0], size: [0.012, 0.1, 0.074] });
  }
  kit.mesh(tape, kit.felt, head);
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(0.44, 0.26),
    new THREE.MeshStandardMaterial({
      roughness: 0.9,
      map: canvasTexture(440, 260, (ctx) => {
        ctx.fillStyle = "#cdbf98";
        ctx.fillRect(0, 0, 440, 260);
        ctx.strokeStyle = "#6e2620";
        ctx.lineWidth = 8;
        ctx.strokeRect(16, 16, 408, 228);
        ctx.fillStyle = "#2b211b";
        ctx.textAlign = "center";
        ctx.font = "bold 50px monospace";
        ctx.fillText("UNDERSTUDY", 220, 108);
        ctx.font = "34px monospace";
        ctx.fillText("not in use", 220, 176);
      }),
    })
  );
  const pinned = onFace(-0.34, 0.56);
  label.position.copy(pinned).add(at(0, -0.02, 0.1));
  label.rotation.set(-0.35, -0.35, 0.16);
  label.castShadow = true;
  head.add(label);
  const thread = new Pile();
  cord(thread, [pinned, pinned.clone().add(at(0.02, 0.1, 0.1)), pinned.clone().add(at(0, 0.09, 0.14))], 0.006, "#a5322c", 8);
  kit.mesh(thread, kit.felt, head);

  return {
    root,
    head,
    arms: [],
    stare: (level) => (lit.material as THREE.MeshBasicMaterial).color.setScalar(level),
    pose: () => {},
  };
}
