import type { MapId } from "./maps/catalog";
import { world, overlap, type Box } from "./maps/world";
export type Body = {
  mapId?: MapId;
  steps?: number;
  y?: number;
  running?: boolean;
  crouch?: boolean;
  x: number;
  z: number;
  pose: number;
  turn: number;
};
export const poses = [
  "Đứng",
  "Ngồi ghế",
  "Dang tay",
  "Nghiêng",
  "Chữ X",
  "Giơ tay",
  "Ngồi thiền",
  "Quỳ gối",
  "Ôm gối",
  "Ngồi duỗi",
  "Nép sát",
  "Nằm ngửa",
  "Nằm sấp",
  "Nằm nghiêng",
  "Máy bay",
  "Chào cờ",
  "Thăng bằng",
] as const;
export const dollScale = 0.72;

export type Bone = {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  dz: number;
  r: number;
  index: number;
};
export function localBones(pose: number) {
  const sit = pose === 1,
    spread = pose === 2,
    lean = pose === 3;
  const hip = [6, 9].includes(pose)
      ? 0.081
      : pose === 7
        ? 0.238
        : pose === 8
          ? 0.108
          : pose === 4
            ? 0.327
            : sit
              ? 0.205
              : 0.402,
    tilt = lean ? 0.104 : 0;
  const out: Bone[] = [];
  function add(
    index: number,
    x: number,
    y: number,
    z: number,
    X: number,
    Y: number,
    Z: number,
    r: number,
  ) {
    out.push({
      index,
      x,
      y,
      z,
      dx: X - x,
      dy: Y - y,
      dz: Z - z,
      r,
    });
  }
  add(0, tilt * 1.42, hip + 0.489, 0, tilt * 1.42, hip + 0.508, 0, 0.092);
  add(1, tilt * 0.9, hip + 0.287, 0, tilt * 1.4, hip + 0.437, 0, 0.052);
  for (const sign of [-1, 1]) {
    add(1, sign * 0.042, hip, 0, tilt + sign * 0.052, hip + 0.277, 0, 0.076);
    const arm = sign < 0 ? 2 : 4,
      i = arm + 1;
    const shoulder = tilt + sign * 0.122;
    function reach(x: number, y: number, z = 0) {
      add(arm, shoulder, hip + 0.272, 0, x, hip + y, z, 0.047);
    }
    function bend(
      elbow: [number, number, number],
      hand: [number, number, number],
    ) {
      add(arm, shoulder, hip + 0.266, 0, ...elbow, 0.046);
      add(arm, ...elbow, ...hand, 0.043);
    }
    if (pose === 4) reach(sign * 0.34, 0.485);
    else if (pose === 5) reach(sign * 0.21, 0.58);
    else if (pose === 6)
      bend([sign * 0.164, 0.202, 0.041], [sign * 0.116, 0.147, 0.176]);
    else if (pose === 7) reach(sign * 0.136, 0.014, 0.146);
    else if (pose === 8)
      bend([sign * 0.171, 0.235, 0.105], [sign * 0.052, 0.287, 0.191]);
    else if (pose === 9) reach(sign * 0.186, -0.026, -0.085);
    else if (pose === 10) reach(sign * 0.145, -0.036);
    else if (pose === 12) reach(sign * 0.21, 0.563);
    else if (pose === 13) reach(sign * 0.123, 0.04, 0.178);
    else if (pose === 15 && sign === 1)
      bend([0.278, 0.704, 0], [0.099, 0.902, 0.052]);
    else if (pose === 16) reach(sign * 0.37, 0.119);
    else
      reach(
        tilt * 0.65 +
          sign * (spread || pose === 14 ? 0.433 : lean ? 0.239 : 0.19),
        spread || pose === 14 ? 0.261 : -0.016,
        sit ? 0.114 : 0,
      );
    function fold(
      knee: [number, number, number],
      foot: [number, number, number],
    ) {
      add(i, sign * 0.061, hip, 0, ...knee, 0.055);
      add(i, ...knee, ...foot, 0.053);
    }
    if (pose === 4) add(i, sign * 0.061, hip, 0, sign * 0.276, 0.055, 0, 0.055);
    else if (pose === 6)
      fold([sign * 0.228, 0.061, 0.124], [-sign * 0.018, 0.056, 0.185]);
    else if (pose === 7)
      fold([sign * 0.066, 0.055, 0.024], [sign * 0.078, 0.054, -0.145]);
    else if (pose === 8)
      fold([sign * 0.093, 0.26, 0.156], [sign * 0.075, 0.054, 0.214]);
    else if (pose === 9)
      add(i, sign * 0.061, hip, 0, sign * 0.074, 0.055, 0.349, 0.055);
    else if (pose === 16 && sign === 1)
      fold([0.216, 0.282, 0.065], [0.102, 0.176, 0]);
    else if (sit) {
      add(i, sign * 0.065, hip, 0, sign * 0.085, 0.206, 0.185, 0.055);
      add(i, sign * 0.085, 0.206, 0.185, sign * 0.085, 0.055, 0.207, 0.055);
    } else add(i, sign * 0.066, hip, 0, sign * 0.065, 0.053, 0, 0.053);
  }
  return orient(out, pose);
}

function orient(rig: Bone[], pose: number) {
  if (pose < 11 || pose > 14) return rig;
  const angle =
    pose === 13
      ? -Math.PI / 2
      : pose === 14
        ? 1.04
        : pose === 11
          ? -Math.PI / 2
          : Math.PI / 2;
  const c = Math.cos(angle),
    s = Math.sin(angle);
  for (const b of rig) {
    if (pose === 13) {
      const y = b.y - 0.5;
      b.y = b.x * s + y * c;
      b.x = b.x * c - y * s;
      const dy = b.dy;
      b.dy = b.dx * s + dy * c;
      b.dx = b.dx * c - dy * s;
    } else {
      const y = b.y - 0.5;
      b.y = y * c - b.z * s;
      b.z = y * s + b.z * c;
      const dy = b.dy;
      b.dy = dy * c - b.dz * s;
      b.dz = dy * s + b.dz * c;
    }
  }
  const low = Math.min(...rig.map((b) => Math.min(b.y, b.y + b.dy) - b.r));
  for (const b of rig) b.y -= low;
  return rig;
}
const rigs = poses.map((_, i) => localBones(i));
export function poseCenter(pose: number) {
  const rig = rigs[pose];
  return (
    (Math.max(...rig.map((b) => Math.max(b.y, b.y + b.dy) + b.r)) * dollScale) /
    2
  );
}
export function bones(p: Body): Bone[] {
  const c = Math.cos((p.turn * Math.PI) / 2) * dollScale,
    s = Math.sin((p.turn * Math.PI) / 2) * dollScale;
  return rigs[p.crouch ? 1 : p.pose].map((b) => ({
    index: b.index,
    r: b.r * dollScale,
    x: p.x + b.x * c + b.z * s,
    y: (p.y ?? 0) + b.y * dollScale,
    z: p.z + b.z * c - b.x * s,
    dx: b.dx * c + b.dz * s,
    dy: b.dy * dollScale,
    dz: b.dz * c - b.dx * s,
  }));
}
export function distance(b: Bone, x: number, y: number, z: number) {
  const a = x - b.x,
    c = y - b.y,
    d = z - b.z;
  const t = Math.min(
    1,
    Math.max(
      0,
      (a * b.dx + c * b.dy + d * b.dz) /
        (b.dx * b.dx + b.dy * b.dy + b.dz * b.dz),
    ),
  );
  return (
    Math.sqrt((a - t * b.dx) ** 2 + (c - t * b.dy) ** 2 + (d - t * b.dz) ** 2) -
    b.r
  );
}
export function surface(
  rig: Bone[],
  x: number,
  y: number,
  z: number,
  scale = dollScale,
) {
  // Joints blend softly, but the head only melts into the neck: raised arms
  // beside the head stay separate limbs instead of fusing into one blob.
  let a = Infinity;
  for (const b of rig) {
    if (b.index === 0) continue;
    const d = distance(b, x, y, z);
    const k =
      (b.index === 1 ? 0.043 : b.index === 3 || b.index === 5 ? 0.014 : 0.024) *
      scale;
    a = smoothUnion(a, d, k);
  }
  const head = rig.find((b) => b.index === 0),
    neck = rig.find((b) => b.index === 1);
  if (!head || !neck) return a;
  return Math.min(
    a,
    smoothUnion(distance(head, x, y, z), distance(neck, x, y, z), 0.043 * scale),
  );
}
function smoothUnion(a: number, d: number, k: number) {
  const blend = Math.max(k - Math.abs(a - d), 0);
  return Math.min(a, d) - (blend * blend) / (4 * k);
}
export function parts(p: Body): Box[] {
  return bones(p).map((b) => ({
    x: b.x + b.dx / 2,
    y: b.y + b.dy / 2,
    z: b.z + b.dz / 2,
    w: Math.abs(b.dx) + 2 * b.r,
    h: Math.abs(b.dy) + 2 * b.r,
    d: Math.abs(b.dz) + 2 * b.r,
    color: 0,
  }));
}
export function fits(p: Body, others: Body[]) {
  const blocks = world(p.mapId).nearby(p.x, p.z);
  const obstacles = others.filter((o) => o !== p).flatMap(parts);
  return parts(p).every(
    (b) =>
      !blocks.some((other) => other.y > 0 && overlap(b, other)) &&
      !obstacles.some((other) => overlap(b, other)),
  );
}
