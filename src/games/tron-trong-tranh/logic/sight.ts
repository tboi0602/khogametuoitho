import type { MapId } from "./maps/catalog";
import { bones, bodyScale, surface, parts, type Body } from "./doll";
import { wall, type Point } from "./maps/world";
// Allow space for the full near plane, including the corners.
export const cameraPadding = 0.04;
export type Eye = {
  mapId?: MapId;
  steps?: number;
  y?: number;
  crouch?: boolean;
  prone?: boolean;
  third?: boolean;
  x: number;
  z: number;
  yaw: number;
  facing?: number;
  pitch: number;
};
export const practiceTarget = { x: 1.28, z: -4.25, pose: 9, turn: 0 };
export function forward({ yaw, pitch }: Pick<Eye, "yaw" | "pitch">) {
  return {
    x: Math.sin(yaw) * Math.cos(pitch),
    y: Math.sin(pitch),
    z: -Math.cos(yaw) * Math.cos(pitch),
  };
}
export function origin(e: Eye) {
  // Eyes match the 1.48 m standing / 0.96 m crouch / 0.36 m prone clay hunter.
  const eyes = {
    x: e.x,
    y: (e.y ?? 0) + (e.prone ? 0.24 : e.crouch ? 0.8 : 1.28),
    z: e.z,
  };
  if (!e.third) return eyes;
  const shoulder = { x: Math.cos(e.yaw), y: 0.32, z: Math.sin(e.yaw) };
  const offset = Math.max(
    0,
    Math.min(
      e.prone ? 0.22 : 0.46,
      wall(eyes, shoulder, cameraPadding, e.mapId) - 0.003,
    ),
  );
  return {
    x: e.x + shoulder.x * offset,
    y: eyes.y + shoulder.y * offset,
    z: e.z + shoulder.z * offset,
  };
}
export function target<T extends Body>(
  e: Eye,
  people: T[],
  v: Point = forward(e),
) {
  const o = origin(e);
  let best = wall(o, v, 0, e.mapId),
    hit: T | undefined;
  const len = Math.hypot(v.x, v.y, v.z);
  if (!len) return;
  for (const p of people) {
    const rig = bones(p);
    const scale = bodyScale(p);
    let t = 0;
    for (let i = 0; i < 72 && t < best; i++) {
      const gap = surface(
        rig,
        o.x + t * v.x,
        o.y + t * v.y,
        o.z + t * v.z,
        scale,
      );
      if (gap < 0.0015) {
        best = t;
        hit = p;
        break;
      }
      t += gap / len;
    }
  }
  return hit;
}
// Half-angle of the cone in which a passing seeker "looks at" a hider.
export const glanceCone = Math.cos((60 * Math.PI) / 180);
/**
 * How squarely the seeker is looking at an unblocked part of this body:
 * 0 outside the cone or fully hidden, rising to 1 at the crosshair.
 */
export function exposure(e: Eye, p: Body, people: Body[]) {
  const f = forward(e);
  const o = origin(e);
  let best = 0;
  for (const b of parts(p)) {
    const v = { x: b.x - o.x, y: b.y - o.y, z: b.z - o.z };
    const d = Math.hypot(v.x, v.y, v.z);
    if (!d) continue;
    const cos = (v.x * f.x + v.y * f.y + v.z * f.z) / d;
    const centred = (cos - glanceCone) / (1 - glanceCone);
    if (centred > best && target(e, people, v) === p) best = centred;
  }
  return best;
}
export function visible(e: Eye, p: Body, people: Body[]) {
  const f = forward(e);
  let count = 0;
  for (const b of parts(p)) {
    const o = origin(e);
    const v = { x: b.x - o.x, y: b.y - o.y, z: b.z - o.z };
    const d = Math.hypot(v.x, v.y, v.z);
    if (
      v.x * f.x + v.y * f.y + v.z * f.z > d * 0.88 &&
      target(e, people, v) === p &&
      ++count === 2
    )
      return true;
  }
  return false;
}
