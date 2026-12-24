import type { RigidBody } from "./physics";

/** x, y, z in centimetres and one packed unit quaternion per body. */
export const BODY_STRIDE = 4;

// Smallest-three encoding. The three stored components are in ±1/√2.
// Keep zeros cheap in JSON (an identity rotation is just 3). Arithmetic
// packing avoids JS bitwise truncation of the 35-bit result.
const SCALE = 1447;
const BASE = 2048;
export function packRotation(x: number, y: number, z: number, w: number) {
  const q = [x, y, z, w];
  let largest = 0;
  for (let i = 1; i < 4; i++) if (Math.abs(q[i]) > Math.abs(q[largest])) largest = i;
  const scale = q[largest] < 0 ? -SCALE : SCALE;
  let bits = 0;
  for (let i = 0; i < 4; i++) {
    if (i !== largest) bits = bits * BASE + (Math.round(q[i] * scale) & (BASE - 1));
  }
  return bits * 4 + largest;
}

export function unpackRotation(value: number) {
  const largest = value % 4;
  let bits = Math.floor(value / 4);
  const q = [0, 0, 0, 0];
  let sum = 0;
  for (let i = 3; i >= 0; i--) {
    if (i === largest) continue;
    const n = bits % BASE;
    bits = Math.floor(bits / BASE);
    q[i] = (n >= BASE / 2 ? n - BASE : n) / SCALE;
    sum += q[i] * q[i];
  }
  q[largest] = Math.sqrt(Math.max(0, 1 - sum));
  return q;
}

export function packBodies(bodies: readonly RigidBody[], out: number[] = []) {
  for (const body of bodies) {
    const p = body.translation();
    const q = body.rotation();
    out.push(Math.round(p.x * 100), Math.round(p.y * 100), Math.round(p.z * 100), packRotation(q.x, q.y, q.z, q.w));
  }
  return out;
}

export type Pose = { x: number; y: number; z: number; qx: number; qy: number; qz: number; qw: number };

/** Reads body `index` back to metres and a normalised quaternion. */
export function readBody(packed: readonly number[], index: number): Pose {
  const o = index * BODY_STRIDE;
  const [qx, qy, qz, qw] = unpackRotation(packed[o + 3]);
  return { x: packed[o] / 100, y: packed[o + 1] / 100, z: packed[o + 2] / 100, qx, qy, qz, qw };
}
