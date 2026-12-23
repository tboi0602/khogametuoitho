import { fits, parts, type Body } from "./doll";
import { world, overlap } from "./maps/world";
import type { Doll } from "./rules";

/** Horizontal / lying poses (for UI grouping; all poses can now cling to walls). */
export const lying = (pose: number) =>
  pose === 1 || pose === 5 || pose === 8 || pose === 13 || pose === 21 || pose === 22;

// Keep the new silhouette tangent to the original supporting wall, including
// horizontal poses like "Nằm chống đầu" pressed above doorways or in alcoves.
export function setStance(
  p: Doll,
  others: Body[],
  pose: number,
  turn = p.turn,
) {
  const next = { ...p, pose, turn };
  const peers = others.filter((other) => other !== p);
  if (p.climbing) {
    const axis = p.gripX ? "x" : "z",
      across = axis === "x" ? "z" : "x",
      width = axis === "x" ? "w" : "d",
      depth = axis === "x" ? "d" : "w",
      sign = Math.sign(p.gripX || p.gripZ);
    const old = parts(p);
    const supports = world(p.mapId)
      .nearby(p.x, p.z)
      .filter(
        (w) =>
          w.y > 0 &&
          old.some((part) =>
            overlap({ ...part, [axis]: part[axis] + sign * 0.006 }, w),
          ),
      );
    if (!supports.length) return false;
    // Snap directly against the ACTUAL supporting wall face instead of the old pose's
    // max extent (which could include a head sticking above a half-wall and create a gap!).
    const wallFace = Math.min(
      ...supports.map((w) => (w[axis] - sign * (w[width] / 2)) * sign),
    );
    const nextParts = parts(next);
    const touching = nextParts.filter((part) =>
      supports.some(
        (w) =>
          Math.abs(w.y - part.y) * 2 < w.h + part.h &&
          Math.abs(w[across] - part[across]) * 2 < w[depth] + part[depth],
      ),
    );
    const refParts = touching.length ? touching : nextParts;
    const nextEdge = Math.max(
      ...refParts.map((part) => part[axis] * sign + part[width] / 2),
    );
    next[axis] += (wallFace - 0.0001 - nextEdge) * sign;
    // Never allow a pose-shift to jump across the centre plane of any nearby wall.
    const delta = next[axis] - p[axis];
    if (Math.abs(delta) > 1e-6) {
      const lo = Math.min(p[axis], next[axis]);
      const hi = Math.max(p[axis], next[axis]);
      const candidatesForCross = parts(next);
      const crossedWall = world(p.mapId)
        .nearby(next.x, next.z)
        .some(
          (w) =>
            w.y > 0 &&
            w[axis] > lo &&
            w[axis] < hi &&
            candidatesForCross.some(
              (part) =>
                Math.abs(w.y - part.y) * 2 < w.h + part.h &&
                Math.abs(w[across] - part[across]) * 2 < w[depth] + part[depth],
            ),
        );
      if (crossedWall) return false;
    }
    const candidates = parts(next);
    if (
      !supports.some((w) =>
        candidates.some((part) =>
          overlap({ ...part, [axis]: part[axis] + sign * 0.006 }, w),
        ),
      )
    )
      return false;
    if (!fits(next, peers)) return false;
    Object.assign(p, { pose, turn, x: next.x, z: next.z });
    return true;
  }

  // Non-climbing pose change: if the new pose fits cleanly, apply it; otherwise try a
  // tiny pull-back nudge away from an adjacent wall/prop (never crossing a wall center).
  if (!fits(next, peers)) {
    const blocks = world(p.mapId).nearby(p.x, p.z);
    let nudged = false;
    outer: for (const dist of [0.05, 0.1, 0.18, 0.28, 0.38]) {
      for (const [dx, dz] of [
        [dist, 0],
        [-dist, 0],
        [0, dist],
        [0, -dist],
      ]) {
        const trial = { ...next, x: p.x + dx, z: p.z + dz };
        const axis: "x" | "z" = dx ? "x" : "z";
        const across = axis === "x" ? "z" : "x";
        const depth = axis === "x" ? "d" : "w";
        const lo = Math.min(p[axis], trial[axis]);
        const hi = Math.max(p[axis], trial[axis]);
        const tp = parts(trial);
        const crossed = blocks.some(
          (w) =>
            w.y > 0 &&
            w[axis] > lo &&
            w[axis] < hi &&
            tp.some(
              (part) =>
                Math.abs(w.y - part.y) * 2 < w.h + part.h &&
                Math.abs(w[across] - part[across]) * 2 < w[depth] + part[depth],
            ),
        );
        if (!crossed && fits(trial, peers)) {
          next.x = trial.x;
          next.z = trial.z;
          nudged = true;
          break outer;
        }
      }
    }
    if (!nudged) return false;
  }

  // Re-evaluate vertical support whenever changing pose off the floor so switching to a
  // narrower/shorter pose on a slope or ledge settles cleanly instead of hovering in air.
  let nextY = p.y;
  let nextGround = p.ground;
  if (nextY > 0) {
    const probe = { ...next, y: Math.max(0, nextY - 0.005) };
    if (fits(probe, peers)) {
      nextGround = false;
      // Snap small drop (<= 0.14 m) immediately so switching pose on sloped/stepped roofs feels instant.
      for (let step = 0; step < 14; step++) {
        const lower = Math.max(0, nextY - 0.01);
        if (!fits({ ...next, y: lower }, peers)) break;
        nextY = lower;
        if (nextY === 0) {
          nextGround = true;
          break;
        }
      }
    }
  }
  Object.assign(p, {
    pose,
    turn,
    x: next.x,
    z: next.z,
    y: nextY,
    ground: nextGround,
  });
  return true;
}
