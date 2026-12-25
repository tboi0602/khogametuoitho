// Minimal vector/quaternion helpers for the ragdoll controllers (Rapier uses plain {x,y,z(,w)} objects).
export type Vec = [number, number, number];
export type V3 = { x: number; y: number; z: number };
export type Q = { x: number; y: number; z: number; w: number };

export const v3 = (x = 0, y = 0, z = 0): V3 => ({ x, y, z });
export const add = (a: V3, b: V3): V3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
export const sub = (a: V3, b: V3): V3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
export const scale = (a: V3, s: number): V3 => ({ x: a.x * s, y: a.y * s, z: a.z * s });
export const length = (a: V3) => Math.hypot(a.x, a.y, a.z);
export function clampLength(a: V3, max: number): V3 {
  const l = length(a);
  return l > max ? scale(a, max / l) : a;
}

export const qIdentity = (): Q => ({ x: 0, y: 0, z: 0, w: 1 });
export function qMul(a: Q, b: Q): Q {
  return {
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
  };
}
export const qConj = (q: Q): Q => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w });
export function qAxis(axis: V3, angle: number): Q {
  const s = Math.sin(angle / 2);
  return { x: axis.x * s, y: axis.y * s, z: axis.z * s, w: Math.cos(angle / 2) };
}
/** Rotation about +Y; yaw 0 faces +Z, forward = (sin yaw, 0, cos yaw). */
export const qYaw = (yaw: number) => qAxis(v3(0, 1, 0), yaw);
export const qPitch = (angle: number) => qAxis(v3(1, 0, 0), angle);
/** Rotation about +Z (forward axis): positive tips the doll's head toward its right (−X). */
export const qRoll = (angle: number) => qAxis(v3(0, 0, 1), angle);

export function rotate(q: Q, p: V3): V3 {
  const t = qMul(qMul(q, { x: p.x, y: p.y, z: p.z, w: 0 }), qConj(q));
  return { x: t.x, y: t.y, z: t.z };
}

/** Shortest rotation vector (axis * angle) taking orientation `from` to `to`, in world space. */
export function rotationBetween(from: Q, to: Q): V3 {
  let d = qMul(to, qConj(from));
  if (d.w < 0) d = { x: -d.x, y: -d.y, z: -d.z, w: -d.w };
  const s = Math.hypot(d.x, d.y, d.z);
  if (s < 1e-9) return v3();
  const angle = 2 * Math.atan2(s, d.w);
  return scale(v3(d.x, d.y, d.z), angle / s);
}

export const forward = (yaw: number) => v3(Math.sin(yaw), 0, Math.cos(yaw));
/** Screen-right for a camera looking along `forward(yaw)`. */
export const right = (yaw: number) => v3(-Math.cos(yaw), 0, Math.sin(yaw));
export const lookDirection = (yaw: number, pitch: number) =>
  v3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));

export function wrapAngle(a: number) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}
