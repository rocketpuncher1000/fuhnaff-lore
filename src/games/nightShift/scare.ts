// The jumpscares' stage: lights, camera, and what happens in each scene.
import * as THREE from "three";
import { isHandheld } from "../three/stage";
import { buildOtis } from "./cast/otis";
import { createKit, type Actor, type Kit } from "./cast/parts";
import { buildTally } from "./cast/tally";
import { buildThimble } from "./cast/thimble";
import { buildUnderstudy } from "./cast/understudy";
import { buildWick } from "./cast/wick";
import { DOOR_X, WALL_Z, buildOffice } from "./office";
import { LIGHTS_OUT, MUSIC_BOX, SCENES, type SceneId, type Who } from "./scenes";

const CAST: Record<Who, (kit: Kit) => Actor> = { wick: buildWick, otis: buildOtis, thimble: buildThimble, tally: buildTally, understudy: buildUnderstudy };
const { smoothstep, lerp, clamp } = THREE.MathUtils;
const EYE = new THREE.Vector3(0, 1.5, 3.1); // where you sit

// The camera's glass: blacks out, or fills with static.
const glassVertex = "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";
const glassFragment = `
uniform float dark, snow, time;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 cell = floor(gl_FragCoord.xy / 3.0);
  float grain = hash(cell + floor(time * 30.0) * 7.13);
  float line = 0.75 + 0.25 * sin(gl_FragCoord.y * 0.9);
  float tear = step(0.93, hash(vec2(floor(cell.y / 5.0), floor(time * 12.0))));
  vec3 color = vec3(0.9, 0.97, 1.0) * grain * grain * line * (0.5 + 0.3 * tear);
  gl_FragColor = vec4(mix(color, vec3(0.0), dark), max(dark, snow));
}`;

export function createScare(canvas: HTMLCanvasElement, cast: Who[], { calm }: { calm: boolean }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isHandheld() ? 1.5 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#020203");
  const camera = new THREE.PerspectiveCamera(46, 1, 0.05, 40);
  const kit = createKit();
  buildOffice(scene);
  const actors = new Map([...new Set(cast)].map((who) => [who, CAST[who](kit)]));
  for (const { root } of actors.values()) scene.add(root);

  // One hard lamp over your shoulder makes every shadow.
  const lamp = new THREE.SpotLight("#ffe2b4", 0, 0, 0.95, 0.45, 1.3);
  lamp.position.set(1.15, 2.85, 2.95);
  lamp.castShadow = true;
  lamp.shadow.mapSize.setScalar(isHandheld() ? 1024 : 2048);
  lamp.shadow.camera.near = 0.3;
  lamp.shadow.camera.far = 16;
  lamp.shadow.bias = -0.0015;
  lamp.shadow.normalBias = 0.012;
  const gloom = new THREE.HemisphereLight("#3b4f63", "#1a0f0c", 0);
  const fill = new THREE.PointLight("#7fa0b8", 0, 7); // the monitors' glow, from below
  fill.position.set(-0.9, 0.75, 2.7);
  const hall = new THREE.PointLight("#8fb5c9", 0, 9, 1.2); // behind whoever is in the doorway
  const far = new THREE.PointLight("#b9a26a", 0, 9, 1.2); // further down it
  scene.add(lamp, lamp.target, gloom, fill, hall, far);

  const glass = new THREE.ShaderMaterial({
    vertexShader: glassVertex,
    fragmentShader: glassFragment,
    uniforms: { dark: { value: 0 }, snow: { value: 0 }, time: { value: 0 } },
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), glass);
  pane.frustumCulled = false;
  pane.renderOrder = 10;
  scene.add(pane);

  let close = 1; // how far off a face fills the screen
  function resize(width: number, height: number) {
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = camera.aspect < 1 ? 58 : 46;
    close = camera.aspect < 1 ? clamp(0.72 / camera.aspect, 0.95, 1.6) : 1;
    camera.updateProjectionMatrix();
  }

  const look = new THREE.Vector3();
  const spot = new THREE.Vector3();
  function setLights(level: { lamp: number; gloom: number; fill: number; hall: number; far?: number }) {
    lamp.intensity = level.lamp;
    gloom.intensity = level.gloom;
    fill.intensity = level.fill;
    hall.intensity = level.hall;
    far.intensity = level.far ?? 0;
  }
  // Stands someone `k` of the way from a spot on the floor to right in front of
  // you, with their face `away` times the closest distance.
  function bring({ root, head }: Actor, [x, z]: [number, number], k: number, away = 1, drop = 0) {
    root.position.set(0, 0, 0);
    root.updateMatrixWorld(true);
    head.getWorldPosition(spot);
    root.position.set(lerp(x, EYE.x - spot.x, k), lerp(0, EYE.y - spot.y - drop, k), lerp(z, EYE.z - close * away - spot.z, k));
  }
  const reach = ({ arms }: Actor, k: number, time: number, fury: number) =>
    arms.forEach(({ shoulder, elbow }, i) => {
      const side = i ? -1 : 1;
      shoulder.rotation.set(-1.75 * k + Math.sin(time * 47 + i * 2) * 0.07 * fury, 0, side * (0.12 + 0.5 * k));
      elbow.rotation.set(-0.15 - 0.5 * k, 0, side * -0.35 * k);
    });

  // A face that came at you: head thrashing, lamp swinging.
  function inYourFace(actor: Actor, k: number, time: number, fury: number, tilt = 0) {
    actor.head.rotation.set(-0.02 + Math.sin(time * 61) * 0.06 * fury, Math.sin(time * 47) * 0.1 * fury, tilt + Math.sin(time * 53) * 0.08 * fury);
    actor.root.rotation.x = 0.14 * k;
    setLights({ lamp: lerp(26, 13, k), gloom: lerp(0.3, 0.12, k), fill: lerp(0.8, 0.7, k), hall: 9 * (1 - k * 0.6) });
  }

  const play: Record<SceneId, (t: number, actor: Actor) => { shake: number; dark?: number; snow?: number }> = {
    // A face in the left doorway, lit by each note of a music box. Then not.
    "lights-out"(t, actor) {
      const { hit, seconds } = SCENES["lights-out"];
      const k = smoothstep(t, hit - 0.13, hit);
      if (k > 0) {
        const fury = calm ? 0 : Math.exp(-Math.max(0, t - hit) * 0.5);
        actor.pose({ time: t, open: 0.55 + 0.45 * Math.abs(Math.sin(t * 17)), fury: 1 });
        reach(actor, k, t, fury);
        inYourFace(actor, k, t, fury);
        actor.lights?.(1, 1);
        bring(actor, [-DOOR_X, WALL_Z], k);
        return { shake: k, dark: smoothstep(t, seconds - 0.25, seconds - 0.18) };
      }
      let note = 0;
      for (const [at] of MUSIC_BOX) if (t >= at) note = Math.exp(-(t - at) * 4.2) * smoothstep(t, at, at + 0.05);
      if (t > LIGHTS_OUT) note = 0;
      actor.pose({ time: t, open: 0.1 + note * 0.12, fury: 0 });
      reach(actor, 0, t, 0);
      actor.arms[1].shoulder.rotation.x = -0.75; // holding the lantern up
      actor.arms[1].elbow.rotation.x = -0.95;
      actor.head.rotation.set(0.05, 0.28, MUSIC_BOX.filter(([at]) => t >= at).length % 2 ? 0.13 : -0.13);
      actor.root.rotation.x = 0;
      actor.lights?.(note, 1);
      bring(actor, [-DOOR_X + 0.05, WALL_Z + 0.25], 0);
      look.set(-DOOR_X, 1.5, WALL_Z);
      setLights({ lamp: 0, gloom: 0.02 + note * 0.1, fill: 0, hall: 0, far: note * 3.2 });
      far.position.set(-DOOR_X + 0.25, 1.25, WALL_Z + 0.95); // her lantern on her own face
      return { shake: 0, dark: t > LIGHTS_OUT ? 1 : 0 };
    },
    // The same face, from the right, with one eye failing.
    "one-eye"(t, actor) {
      const { hit, seconds } = SCENES["one-eye"];
      const k = smoothstep(t, 0.1, hit);
      const fury = calm ? 0 : Math.exp(-Math.max(0, t - hit) * 0.5);
      actor.pose({ time: t, open: 0.35 + 0.65 * k, fury: k });
      reach(actor, k, t, fury);
      inYourFace(actor, k, t, fury, -0.16 * k);
      actor.root.rotation.y = lerp(-0.7, -0.14, k);
      actor.lights?.(1, calm ? 0.1 : Math.sin(t * 71) * Math.sin(t * 43) > -0.1 ? 0 : 1);
      bring(actor, [2.5, -0.6], k, 0.84);
      look.set(1.5, 1.45, 0);
      return { shake: k, dark: smoothstep(t, seconds - 0.2, seconds - 0.12) };
    },
    // Out of the left doorway, mouth first. The eyes change as he comes.
    "left-door"(t, actor) {
      const { hit, seconds } = SCENES["left-door"];
      const k = smoothstep(t, 0.16, hit);
      const fury = calm ? 0 : Math.exp(-Math.max(0, t - hit) * 0.45);
      actor.pose({ time: t, open: 0.1 + k * (0.75 + 0.15 * Math.sin(t * 31) * fury), fury: smoothstep(t, 0.12, hit + 0.12) });
      reach(actor, k, t, fury);
      inYourFace(actor, k, t, fury, 0.1 * k);
      actor.root.rotation.y = lerp(0.4, 0.08, k);
      bring(actor, [-DOOR_X, WALL_Z - 0.35], k, 1.25, -0.17);
      look.set(-DOOR_X, 1.45, WALL_Z);
      return { shake: k * 1.5, dark: smoothstep(t, seconds - 0.2, seconds - 0.12) };
    },
    // Her head arrives from the right doorway before the rest of her.
    "right-door"(t, actor) {
      const { hit, seconds } = SCENES["right-door"];
      const k = smoothstep(t, 0.14, hit);
      const fury = calm ? 0 : Math.exp(-Math.max(0, t - hit) * 0.5);
      const open = smoothstep(t, hit - 0.02, hit + 0.22);
      actor.pose({ time: t, open, fury: k });
      reach(actor, k * 0.8, t, fury);
      inYourFace(actor, k, t, fury * 0.8, -0.1 * k);
      actor.root.rotation.y = lerp(-0.4, -0.06, k);
      bring(actor, [DOOR_X, WALL_Z - 0.2], k, 1.1, -0.13 * open);
      look.set(DOOR_X, 1.45, WALL_Z);
      return { shake: k, snow: smoothstep(t, seconds - 0.28, seconds - 0.22), dark: smoothstep(t, seconds - 0.06, seconds) };
    },
    // Down the left hall on skates, then round the door frame. He stays there.
    sprint(t, actor) {
      const { hit, seconds } = SCENES.sprint;
      const run = clamp(t / (hit - 0.1), 0, 1);
      const lean = smoothstep(t, hit - 0.12, hit + 0.06);
      const rattle = calm ? 0 : Math.exp(-Math.max(0, t - hit) * 2) * lean;
      actor.pose({ time: t, open: 0.15 + lean * 0.85, fury: 1 - lean });
      if (lean) {
        actor.arms[0].shoulder.rotation.set(-1.25 * lean, 0, 0.35 * lean); // a hand on the frame
        actor.arms[0].elbow.rotation.x = -0.5;
      }
      actor.root.rotation.set(0, lean * 0.2, 0);
      actor.root.position.set(-DOOR_X + lerp(0.1, -0.68, lean), 0, lerp(WALL_Z - 11, WALL_Z - 0.42, run ** 1.15));
      // Whatever the neck does, the face stays on you, tipped over.
      actor.root.updateMatrixWorld(true);
      actor.head.lookAt(EYE.x - 1.1, 1.5, 1);
      actor.head.rotateZ(lean * -0.75 + Math.sin(t * 49) * 0.09 * rattle);
      actor.head.rotateX(0.12 * lean + Math.sin(t * 58) * 0.06 * rattle);
      look.set(-DOOR_X, lerp(1.3, 1.6, lean), WALL_Z);
      setLights({ lamp: lerp(7, 42, lean), gloom: 0.22, fill: 0.5, hall: 12, far: 16 });
      hall.position.set(-DOOR_X, 2.7, WALL_Z - 1.6);
      far.position.set(-DOOR_X, 2.7, WALL_Z - 6.5);
      return { shake: rattle * 0.8, snow: smoothstep(t, seconds - 0.62, seconds - 0.58), dark: smoothstep(t, seconds - 0.06, seconds) };
    },
    // Just there. Nothing moves.
    finale(t, actor) {
      const { seconds } = SCENES.finale;
      actor.pose({ time: 0, open: 0, fury: 0 });
      actor.root.rotation.set(0.05, 0.06, 0);
      bring(actor, [0, 0], 1, 0.9);
      setLights({ lamp: 13, gloom: 0.1, fill: 0.5, hall: 0 });
      return { shake: 0, dark: t > seconds - 0.1 ? 1 : 0 };
    },
  };

  function render(id: SceneId, seconds: number) {
    const { who, hit, seconds: total } = SCENES[id];
    const actor = actors.get(who);
    if (!actor) return;
    const t = calm ? Math.min(hit + 0.45, total - 0.7) : seconds;
    for (const other of actors.values()) other.root.visible = other === actor;
    look.set(0, 1.45, WALL_Z);
    hall.position.set(id === "right-door" || id === "one-eye" ? DOOR_X : -DOOR_X, 2.4, WALL_Z - 1.1);
    const { shake, dark = 0, snow = 0 } = play[id](t, actor);
    // Once it's on you, you look straight at it.
    const on = id === "sprint" ? 0 : id === "finale" ? 1 : smoothstep(t, hit - 0.1, hit);
    look.lerp(spot.set(0, EYE.y, 0), on);
    camera.position.copy(EYE);
    if (id === "sprint") camera.position.lerp(spot.set(-DOOR_X + 0.3, 1.55, -0.6), smoothstep(t, 0, hit)); // drawn to the door
    if (id === "lights-out" && t < LIGHTS_OUT) camera.position.set(-0.75, 1.5, 0.9); // leaning in to hear it
    lamp.target.position.copy(look);
    const jolt = calm ? 0 : shake * (0.25 + Math.exp(-Math.max(0, t - hit) * 5));
    camera.position.x += Math.sin(t * 67) * 0.05 * jolt;
    camera.position.y += Math.sin(t * 89) * 0.06 * jolt;
    camera.lookAt(look);
    camera.rotateZ(Math.sin(t * 41) * 0.09 * jolt);
    glass.uniforms.dark.value = dark;
    glass.uniforms.snow.value = snow;
    glass.uniforms.time.value = t;
    pane.visible = dark > 0 || snow > 0;
    renderer.render(scene, camera);
  }

  function dispose() {
    scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose();
      (object.material as THREE.MeshStandardMaterial).map?.dispose();
      (object.material as THREE.Material).dispose();
    });
    kit.dispose();
    lamp.dispose();
    renderer.dispose();
  }
  return { resize, render, dispose };
}
