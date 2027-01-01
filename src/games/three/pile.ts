// Simple shapes merged into one geometry, so a whole prop is one thing to draw
// and there are no models to download. Colours are stored per corner.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export type Vec = [x: number, y: number, z: number];
type Look = { at?: Vec; turn?: Vec; size?: Vec | number };

// Collects coloured shapes, then merges them into one geometry.
export class Pile {
  private parts: THREE.BufferGeometry[] = [];

  add(shape: THREE.BufferGeometry, color: string, { at = [0, 0, 0], turn = [0, 0, 0], size = 1 }: Look = {}) {
    const part = shape.index ? shape.toNonIndexed() : shape;
    const scale = typeof size === "number" ? new THREE.Vector3(size, size, size) : new THREE.Vector3(...size);
    part.applyMatrix4(
      new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), scale)
    );
    const { r, g, b } = new THREE.Color(color);
    const count = part.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
    part.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    this.parts.push(part);
    return this;
  }
  // The same shape on both sides of the face.
  pair(shape: () => THREE.BufferGeometry, color: string, { at = [0, 0, 0], turn = [0, 0, 0], size = 1 }: Look = {}) {
    this.add(shape(), color, { at, turn, size });
    return this.add(shape(), color, { at: [-at[0], at[1], at[2]], turn: [turn[0], -turn[1], -turn[2]], size });
  }
  merge() {
    const merged = mergeGeometries(this.parts);
    for (const part of this.parts) part.dispose();
    return merged;
  }
}

export const ball = (w = 20, h = 14) => new THREE.SphereGeometry(1, w, h);
export const cone = (sides = 14) => new THREE.ConeGeometry(1, 1, sides);
export const tube = (top = 1, sides = 20) => new THREE.CylinderGeometry(top, 1, 1, sides);
export const ring = (thickness: number, arc = Math.PI * 2) => new THREE.TorusGeometry(1, thickness, 8, 24, arc);
export const block = () => new THREE.BoxGeometry(1, 1, 1);
