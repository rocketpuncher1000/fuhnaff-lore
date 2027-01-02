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
import { EYES_SHUT, LIGHTS_OUT, MUSIC_BOX, SCENES, type SceneId, type Who } from "./scenes";

const CAST: Record<Who, (kit: Kit) => Actor> = { wick: buildWick, otis: buildOtis, thimble: buildThimble, tally: buildTally, understudy: buildUnderstudy };
const { smoothstep, lerp, clamp } = THREE.MathUtils;
const EYE = new THREE.Vector3(0, 1.5, 3.1); // where you sit

// The camera's glass: grain and a closing-in edge, and it can black out or fill
// with static.
const glassVertex = "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";
const glassFragment = `
uniform float dark, snow, time;
uniform vec2 size;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 cell = floor(gl_FragCoord.xy / mix(1.5, 3.0, snow));
  float grain = hash(cell + floor(time * 24.0) * 7.13);
  float line = 0.75 + 0.25 * sin(gl_FragCoord.y * 0.9);
  float tear = step(0.93, hash(vec2(floor(cell.y / 5.0), floor(time * 12.0))));
  vec2 off = gl_FragCoord.xy / size - 0.5;
  float edge = smoothstep(0.12, 0.55, dot(off, off) * 1.5) * 0.9;
  vec3 color = vec3(0.9, 0.97, 1.0) * grain * grain * line * (0.5 + 0.3 * tear);
  vec3 film = vec3(grain * 0.16) * (1.0 - edge);
  float cover = max(edge, 0.12);
  gl_FragColor = vec4(mix(mix(film, color, snow), vec3(0.0), dark), max(cover, max(dark, snow)));
}`;

// Jerks from one pose to the next instead of moving: -1 to 1, a few times a second.
const twitch = (t: number, seed: number, rate = 13) => {
  const n = Math.sin((Math.floor(t * rate) + seed * 17.3) * 127.1) * 43758.5453;
  return (n - Math.floor(n)) * 2 - 1;
};
// The voice of a bulb that's nearly gone. Dips, but never to a flash.
const ailing = (t: number) => 0.84 + 0.16 * Math.sin(t * 9) * Math.sin(t * 5.3);

export function createScare(canvas: HTMLCanvasElement, cast: Who[], { calm }: { calm: boolean }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isHandheld(), powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#010102");
  scene.fog = new THREE.FogExp2("#010203", 0.06);
  const camera = new THREE.PerspectiveCamera(46, 1, 0.05, 40);
  const kit = createKit();
  const actors = new Map<Who, Actor>();

  // One hard lamp makes every shadow. It hangs over your shoulder until
  // something knocks it to the floor; then it lights a face from below.
  const lamp = new THREE.SpotLight("#ffdcae", 0, 0, 0.95, 0.5, 1.3);
  lamp.castShadow = true;
  lamp.shadow.mapSize.setScalar(1024);
  lamp.shadow.camera.near = 0.2;
  lamp.shadow.camera.far = 14;
  lamp.shadow.bias = -0.002;
  lamp.shadow.normalBias = 0.015;
  const gloom = new THREE.HemisphereLight("#33475a", "#120a08", 0);
  const fill = new THREE.PointLight("#9a2f1c", 0, 7); // a dull red edge, from the side
  const hall = new THREE.PointLight("#9cc4d6", 0, 10, 1.2); // behind whoever is in the doorway
  scene.add(lamp, lamp.target, gloom, fill, hall);

  const glass = new THREE.ShaderMaterial({
    vertexShader: glassVertex,
    fragmentShader: glassFragment,
    uniforms: { dark: { value: 0 }, snow: { value: 0 }, time: { value: 0 }, size: { value: new THREE.Vector2(1, 1) } },
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), glass);
  pane.frustumCulled = false;
  pane.renderOrder = 10;
  scene.add(pane);

  // Built a piece at a time, so the page never stops while it happens.
  const steps: (() => unknown)[] = [() => buildOffice(scene)];
  for (const who of new Set(cast)) {
    steps.push(() => {
      const actor = CAST[who](kit);
      actors.set(who, actor);
      scene.add(actor.root);
    });
  }
  // Browsers that can compile off to the side do, before the first picture.
  steps.push(() => {
    if (!renderer.extensions.has("KHR_parallel_shader_compile")) return;
    pane.visible = true;
    return renderer.compileAsync(scene, camera);
  });
  for (const who of new Set(cast)) steps.push(() => warmUp(who));
  // Does one step, and says whether there are more.
  const build = async () => {
    await steps.shift()?.();
    return steps.length > 0;
  };
  // Does the rest right now.
  const finish = () => {
    while (steps.length) steps.shift()!();
  };

  let [wide, high, sharpness] = [1, 1, Math.min(window.devicePixelRatio, 1.5)]; // the grain hides the rest
  let close = 1; // how far off a face fills the screen
  let lens = 46;
  function resize(width: number, height: number) {
    if (!width || !height) return;
    [wide, high] = [width, height];
    renderer.setPixelRatio(sharpness);
    renderer.setSize(width, height, false);
    renderer.getDrawingBufferSize(glass.uniforms.size.value);
    camera.aspect = width / height;
    lens = camera.aspect < 1 ? 58 : 46;
    close = camera.aspect < 1 ? clamp(0.46 / camera.aspect, 0.66, 1.1) : 0.68;
  }

  // Gets the graphics chip ready with a few unseen pictures, and times them.
  // Draws fewer pixels if it can't keep up.
  function warmUp(who: Who) {
    const id = (Object.keys(SCENES) as SceneId[]).find((id) => SCENES[id].who === who)!;
    const gl = renderer.getContext();
    const pixel = new Uint8Array(4);
    const draw = (t: number) => {
      render(id, t);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); // waits until it's drawn
    };
    draw(SCENES[id].hit + 0.3);
    const begin = performance.now();
    draw(SCENES[id].hit + 0.34);
    draw(SCENES[id].hit + 0.38);
    const each = (performance.now() - begin) / 2;
    const ENOUGH = 11; // ms
    if (each > ENOUGH && sharpness > 0.75) {
      sharpness = Math.max(0.75, sharpness * Math.sqrt(ENOUGH / each));
      resize(wide, high);
    }
  }

  const look = new THREE.Vector3();
  const spot = new THREE.Vector3();
  function setLights(level: { lamp: number; gloom?: number; fill?: number; hall?: number }) {
    lamp.intensity = level.lamp;
    gloom.intensity = level.gloom ?? 0;
    fill.intensity = level.fill ?? 0;
    hall.intensity = level.hall ?? 0;
  }
  // Stands someone `k` of the way from a spot on the floor to right in front of
  // you, with their face `away` times the closest distance.
  function bring({ root, head }: Actor, [x, z]: [number, number], k: number, away = 1, drop = 0) {
    root.position.set(0, 0, 0);
    root.updateMatrixWorld(true);
    head.getWorldPosition(spot);
    root.position.set(lerp(x, EYE.x - spot.x, k), lerp(0, EYE.y - spot.y - drop, k), lerp(z, EYE.z - close * away - spot.z, k));
  }
  // Hands up either side of your face.
  const reach = ({ arms }: Actor, k: number, t: number, fury: number) =>
    arms.forEach(({ shoulder, elbow, hand }, i) => {
      const side = i ? -1 : 1;
      shoulder.rotation.set(-1.1 * k + twitch(t, 3 + i) * 0.09 * fury, 0, side * (0.08 + 0.42 * k));
      elbow.rotation.set(-0.1 - 0.95 * k, 0, side * -0.5 * k);
      hand.rotation.set(0.75 * k + twitch(t, 5 + i, 19) * 0.2 * fury, 0, 0);
    });

  type Shot = { shake: number; dark?: number; snow?: number };
  type Lunge = { from: [number, number]; closer: [number, number]; yaw: number; tilt: number; away?: number; drop?: number; eye?: number };
  // Someone in a doorway, only their outline and their eyes. The light dips and
  // they're nearer. It goes, and they're on you. Then the mouth.
  function lunge(id: SceneId, t: number, actor: Actor, { from, closer, yaw, tilt, away = 1, drop = 0, eye = 1 }: Lunge): Shot {
    const { hit, swallow = 9 } = SCENES[id];
    const rise = 0.13 * close; // so the mouth is in the picture
    const on = t >= hit;
    if (!on) {
      const nearer = t > 0.62;
      const [x, z] = nearer ? closer : from;
      actor.pose({ time: 0, open: nearer ? 0.45 : 0.04, fury: 0 });
      reach(actor, 0, 0, 0);
      actor.head.rotation.set(nearer ? 0.12 : 0.22, 0, (nearer ? -0.5 : 0.28) + twitch(t, 1, 9) * (nearer ? 0.07 : 0.02));
      actor.root.rotation.set(0, yaw * 2, 0);
      actor.stare(0.9, 0.9 * eye);
      bring(actor, [x, z], 0);
      look.set(x * 0.9, 1.5, WALL_Z);
      setLights({ lamp: nearer ? 6 : 2, gloom: 0.22, hall: 24 });
      // One dip between the two, then out altogether.
      const dip = smoothstep(t, 0.52, 0.56) * (1 - smoothstep(t, 0.62, 0.66));
      return { shake: 0, dark: Math.max(dip, smoothstep(t, hit - 0.22, hit - 0.17), 1 - smoothstep(t, 0, 0.18)) };
    }
    const since = t - hit;
    const arrive = calm ? 1 : 1 - Math.exp(-since * 26);
    const gulp = calm ? 0 : clamp((t - swallow) / 0.2, 0, 1) ** 2;
    const fury = calm ? 0 : 0.45 + 0.55 * Math.exp(-since * 2.2);
    // Chews at the air, wider each time.
    const chew = calm ? 0 : Math.max(0, Math.sin(since * 13)) ** 2 * 0.45 * (1 - gulp);
    actor.pose({ time: t, open: Math.min(1.25, 0.55 + 0.5 * arrive - chew + 0.3 * gulp), fury: 1 });
    reach(actor, arrive, t, fury);
    actor.head.rotation.set(-0.05 - gulp * 0.35 + twitch(t, 1) * 0.1 * fury, twitch(t, 2) * 0.14 * fury, tilt + twitch(t, 4, 9) * 0.16 * fury);
    actor.root.rotation.set(0.12, yaw, 0);
    actor.stare(1, eye);
    bring(actor, closer, lerp(0.72, 1, arrive), away * (1 - gulp * 0.55), drop - rise - gulp * 0.26);
    setLights({ lamp: 11 * ailing(t) * (1 - gulp * 0.5), gloom: 0.3, fill: 9, hall: 7 });
    return { shake: fury + gulp, dark: t > swallow + 0.2 ? 1 : 0 };
  }

  const play: Record<SceneId, (t: number, actor: Actor) => Shot> = {
    // A face in the left doorway, lit by each note of a music box. Then just
    // her eyes, and they aren't staying in the doorway.
    "lights-out"(t, actor) {
      const { hit } = SCENES["lights-out"];
      if (t >= hit) return lunge("lights-out", t, actor, { from: [-DOOR_X, WALL_Z], closer: [-0.4, 0.4], yaw: 0, tilt: 0.1 });
      let [note, count] = [0, 0];
      for (const [at] of MUSIC_BOX) {
        if (t < at) break;
        count++;
        note = Math.exp(-(t - at) * 4.2) * smoothstep(t, at, at + 0.05);
      }
      const out = t > LIGHTS_OUT;
      if (out) note = 0;
      const creep = smoothstep(t, LIGHTS_OUT + 0.25, EYES_SHUT);
      // Her head is somewhere new on every note, and her mouth a little wider.
      actor.pose({ time: 0, open: count * 0.055 + creep * 0.3, fury: 0 });
      reach(actor, 0, 0, 0);
      actor.arms[1].shoulder.rotation.x = -0.75; // holding the lantern up
      actor.arms[1].elbow.rotation.x = -0.95;
      actor.head.rotation.set(0.08, 0.25, out ? -0.45 * creep : [0, 0.1, -0.12, 0.2, -0.25, 0.34, -0.42, 0.6, -0.75][count]);
      actor.root.rotation.set(0, 0, 0);
      const eyes = out ? 0.55 * smoothstep(t, LIGHTS_OUT + 0.2, LIGHTS_OUT + 0.6) * (1 - smoothstep(t, EYES_SHUT - 0.04, EYES_SHUT)) : note;
      actor.stare(eyes);
      bring(actor, [-DOOR_X + 0.05, WALL_Z + 0.25], creep * 0.72, 1, -0.05);
      look.set(-DOOR_X, 1.5, WALL_Z);
      setLights({ lamp: 0, gloom: 0.02 + note * 0.1, hall: note * 4.5 });
      hall.position.set(-DOOR_X + 0.35, 0.95, WALL_Z + 0.95); // her lantern, under her own face
      return { shake: 0, dark: t > EYES_SHUT ? 1 : 0 };
    },
    // The same face, from the right, with one eye failing.
    "one-eye": (t, actor) =>
      lunge("one-eye", t, actor, {
        from: [DOOR_X, WALL_Z - 0.3],
        closer: [1.0, -0.5],
        yaw: -0.16,
        tilt: -0.22,
        eye: calm ? 0.1 : twitch(t, 8, 17) > 0.1 ? 1 : 0.04,
      }),
    // Out of the left doorway, mouth first. The eyes change as he comes.
    "left-door": (t, actor) => lunge("left-door", t, actor, { from: [-DOOR_X, WALL_Z - 0.3], closer: [-1.0, -0.5], yaw: 0.1, tilt: 0.14, away: 1.3, drop: -0.1 }),
    // Her head arrives from the right doorway before the rest of her.
    "right-door"(t, actor) {
      const { swallow = 0 } = SCENES["right-door"];
      const shot = lunge("right-door", t, actor, { from: [DOOR_X, WALL_Z - 0.2], closer: [1.0, -0.6], yaw: -0.08, tilt: -0.16, away: 1.15, drop: -0.08 });
      if (t < swallow + 0.16) return shot;
      return { shake: 1, snow: 1, dark: smoothstep(t, swallow + 0.5, swallow + 0.54) };
    },
    // Standing at the far end of the left hall. Then not at the far end.
    sprint(t, actor) {
      const { hit, seconds } = SCENES.sprint;
      const run = clamp((t - 0.6) / (hit - 0.7), 0, 1);
      const lean = smoothstep(t, hit - 0.12, hit + 0.05);
      const rattle = calm ? 0 : (0.3 + Math.exp(-Math.max(0, t - hit) * 2)) * lean;
      const creep = clamp((t - hit) / 1.1, 0, 1); // and he keeps coming in
      actor.pose({ time: t, open: t < 0.6 ? 0 : 0.2 + lean * 0.9, fury: t < 0.6 ? 0.06 : 1 - lean });
      if (lean) {
        actor.arms[0].shoulder.rotation.set(-1.25 * lean, 0, 0.35 * lean); // a hand on the frame
        actor.arms[0].elbow.rotation.x = -0.5;
      }
      actor.stare(1);
      actor.root.rotation.set(0, lean * 0.2, 0);
      actor.root.position.set(-DOOR_X + lerp(0.1, -0.68, lean) + creep * 0.1, 0, lerp(WALL_Z - 9.5, WALL_Z - 0.42, run ** 1.3) + creep * 0.55);
      // Whatever the neck does, the face stays on you, tipped over.
      actor.root.updateMatrixWorld(true);
      actor.head.lookAt(EYE.x - 1.1, 1.5, 1);
      actor.head.rotateZ((t < 0.6 ? 0.5 : 0) + lean * -0.85 - creep * 0.35 + twitch(t, 1, 10) * 0.14 * rattle);
      actor.head.rotateX(0.1 * lean + twitch(t, 2) * 0.1 * rattle);
      look.set(-DOOR_X + 0.06, lerp(1.35, 1.68, lean), WALL_Z);
      // The hall's one light is over his shoulder until he's through it.
      hall.position.set(-DOOR_X, 2.6, lerp(WALL_Z - 10.4, WALL_Z - 2.6, smoothstep(run, 0.2, 1)));
      fill.position.set(-DOOR_X + 0.9, 1.1, WALL_Z + 0.7);
      setLights({ lamp: lean * 15 * ailing(t), gloom: 0.15, fill: lean * 3, hall: 26 });
      return { shake: rattle * 0.7, snow: smoothstep(t, seconds - 0.7, seconds - 0.66), dark: smoothstep(t, seconds - 0.22, seconds - 0.18) };
    },
    // Just there. Nothing moves; the light goes, and something stays on.
    finale(t, actor) {
      const { hit, seconds } = SCENES.finale;
      actor.root.rotation.set(0.05, 0.06, 0);
      bring(actor, [0, 0], 1, 1.1, -0.02);
      const left = calm ? 1 : 1 - smoothstep(t, hit + 0.9, seconds - 0.75);
      actor.stare(1);
      setLights({ lamp: 11 * left, gloom: 0.25 * left, fill: 6 * left });
      return { shake: 0, dark: t < hit || t > seconds - 0.3 ? 1 : 0 };
    },
  };

  function render(id: SceneId, seconds: number) {
    const { who, hit, seconds: total } = SCENES[id];
    const actor = actors.get(who);
    if (!actor) return;
    const t = calm ? Math.min(hit + 0.45, total - 0.9) : seconds;
    for (const other of actors.values()) other.root.visible = other === actor;
    look.set(0, EYE.y, WALL_Z);
    const right = id === "right-door" || id === "one-eye";
    hall.position.set(right ? DOOR_X : -DOOR_X, 2.3, WALL_Z - 1.3);
    fill.position.set(right ? 1.1 : -1.1, 1.5, 2.3);
    const { shake, dark = 0, snow = 0 } = play[id](t, actor);

    const faced = t >= hit && id !== "sprint"; // it's in front of you
    camera.position.copy(EYE);
    // The lens goes wide as it arrives, so whatever is nearest swells.
    camera.fov = faced ? lens + 20 : lens;
    if (id === "sprint") {
      camera.position.set(-DOOR_X + 0.3, 1.52, lerp(0.35, -0.45, smoothstep(t, 0, hit))); // drawn to the door
      camera.fov = lens - 4;
    } else if (id === "lights-out" && t < LIGHTS_OUT) camera.position.set(-0.75, 1.5, 0.9 - t * 0.14); // leaning in to hear it
    else if (!faced) camera.position.z -= t * 0.35;
    camera.updateProjectionMatrix();
    if (faced) {
      look.set(0, EYE.y, 0);
      lamp.position.set(right ? -0.5 : 0.5, 0.95, 3.3);
      lamp.target.position.set(0, 1.65, EYE.z - close);
    } else {
      lamp.position.set(id === "sprint" ? -0.45 : 1.15, id === "sprint" ? 0.55 : 2.85, id === "sprint" ? -0.4 : 2.95);
      lamp.target.position.copy(look);
    }
    const jolt = calm ? 0 : shake * (0.3 + Math.exp(-Math.max(0, t - hit) * 5));
    camera.position.x += twitch(t, 11, 30) * 0.035 * jolt;
    camera.position.y += twitch(t, 12, 30) * 0.045 * jolt;
    camera.lookAt(look);
    camera.rotateZ(twitch(t, 13, 24) * 0.05 * jolt);
    Object.assign(glass.uniforms.dark, { value: dark });
    glass.uniforms.snow.value = snow;
    glass.uniforms.time.value = t;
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
  return { build, finish, resize, render, dispose };
}
