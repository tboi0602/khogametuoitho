import type { RigidBody } from "./physics";

/** Seven integers per body: position in cm, rotation quaternion × 1000. */
export const BODY_STRIDE = 7;

export function packBodies(bodies: readonly RigidBody[], out: number[] = []) {
  for (const body of bodies) {
    const p = body.translation();
    const q = body.rotation();
    out.push(Math.round(p.x * 100), Math.round(p.y * 100), Math.round(p.z * 100), Math.round(q.x * 1000), Math.round(q.y * 1000), Math.round(q.z * 1000), Math.round(q.w * 1000));
  }
  return out;
}

export type Pose = { x: number; y: number; z: number; qx: number; qy: number; qz: number; qw: number };

/** Reads body `index` back to metres and a normalised quaternion. */
export function readBody(packed: readonly number[], index: number): Pose {
  const o = index * BODY_STRIDE;
  const qx = packed[o + 3], qy = packed[o + 4], qz = packed[o + 5], qw = packed[o + 6];
  const n = Math.hypot(qx, qy, qz, qw) || 1;
  return { x: packed[o] / 100, y: packed[o + 1] / 100, z: packed[o + 2] / 100, qx: qx / n, qy: qy / n, qz: qz / n, qw: qw / n };
}
