// What every 3D game needs around its scene.
import * as THREE from "three";

export function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export type Stage = ReturnType<typeof createStage>;

// Most likely a phone or tablet.
export const isHandheld = () => window.matchMedia("(pointer: coarse)").matches;

export function createStage(canvas: HTMLCanvasElement, { shadows = true } = {}) {
  const handheld = isHandheld();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.shadowMap.enabled = shadows;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.5, 120);
  let sharpness = handheld ? 1.5 : 2; // most pixels drawn per CSS pixel

  function resize(width: number, height: number) {
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, sharpness));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  // For a phone that can't keep up: fewer pixels.
  function soften() {
    if (sharpness <= 1) return;
    sharpness -= 0.25;
    resize(canvas.clientWidth, canvas.clientHeight);
  }
  function dispose() {
    scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh || object instanceof THREE.Points)) return;
      object.geometry.dispose();
      for (const material of [object.material].flat()) {
        (material as THREE.MeshStandardMaterial).map?.dispose();
        material.dispose();
      }
    });
    renderer.dispose();
  }
  // A lamp whose shadow covers `reach` around what it points at.
  function lamp(color: string, strength: number, at: [number, number, number], reach: number) {
    const light = new THREE.DirectionalLight(color, strength);
    light.position.set(...at);
    light.castShadow = shadows;
    light.shadow.mapSize.setScalar(handheld ? 512 : 1024);
    light.shadow.bias = -0.0006;
    light.shadow.normalBias = 0.03;
    Object.assign(light.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 40 });
    scene.add(light, light.target);
    return light;
  }
  return { renderer, scene, camera, resize, soften, lamp, dispose };
}

// Bits that fly out and fall: cheese, sparks, dust.
export function createBits(scene: THREE.Scene, count = 60) {
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.1, 1), new THREE.MeshStandardMaterial({ roughness: 0.9 }), count);
  mesh.frustumCulled = false;
  const bits = Array.from({ length: count }, () => ({ at: new THREE.Vector3(), speed: new THREE.Vector3(), life: 0 }));
  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();
  bits.forEach((_, i) => mesh.setColorAt(i, color));
  scene.add(mesh);
  let next = 0;
  let busy = true;
  return {
    burst(x: number, y: number, z: number, amount: number, colors: string[], push = 2) {
      busy = true;
      for (let i = 0; i < amount; i++) {
        const bit = bits[next];
        const a = Math.random() * Math.PI * 2;
        bit.at.set(x, y, z);
        bit.speed.set(Math.cos(a) * Math.random() * push, 1.5 + Math.random() * push, Math.sin(a) * Math.random() * push);
        bit.life = 0.5 + Math.random() * 0.4;
        mesh.setColorAt(next, color.set(colors[i % colors.length]));
        next = (next + 1) % count;
      }
      mesh.instanceColor!.needsUpdate = true;
    },
    move(dt: number, drift = 0) {
      if (!busy) return;
      busy = bits.some((bit) => bit.life > 0);
      bits.forEach((bit, i) => {
        if (bit.life > 0) {
          bit.life -= dt;
          bit.speed.y -= 11 * dt;
          bit.at.addScaledVector(bit.speed, dt);
          bit.at.x -= drift * dt;
        }
        const s = Math.max(0, Math.min(1, bit.life * 3));
        mesh.setMatrixAt(i, matrix.makeScale(s, s, s).setPosition(bit.at));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
