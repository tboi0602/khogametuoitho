import { stepProgress } from "./stride";
import type { MapId } from "./maps/catalog";
import { world, overlap, type Box } from "./maps/world";
import { parts, type Body } from "./doll";

export type Motion = {
  dx: number;
  dz: number;
  ttl: number;
  jump: boolean;
  crouch: boolean;
  run: boolean;
  prone?: boolean;
};
export function spawnMotion(mapId: MapId = "mansion") {
  return {
    mapId,
    steps: 0,
    y: 0,
    vy: 0,
    climbing: false,
    gripX: 0,
    gripZ: 0,
    crouch: false,
    held: false,
    prone: false,
    running: false,
    ground: true,
  };
}
type Mobile = ReturnType<typeof spawnMotion> & { x: number; z: number };
type Actor = Mobile & (Body | { yaw: number; facing?: number });
const idle = {
  dx: 0,
  dz: 0,
  jump: false,
  crouch: false,
  run: false,
  prone: false,
};

function hull(p: Actor): Box[] {
  if ("pose" in p) return parts(p);
  const h = p.prone ? 0.36 : p.crouch ? 0.96 : 1.48;
  return [
    {
      x: p.x,
      y: p.y + h / 2,
      z: p.z,
      w: p.prone ? 0.56 : 0.46,
      d: p.prone ? 0.56 : 0.46,
      h,
      color: 0,
    },
  ];
}
export function canStand(p: Actor) {
  return !obstructed(p);
}
function obstructed(p: Actor) {
  const blocks = world(p.mapId).nearby(p.x, p.z);
  return hull(p).some((b) => blocks.some((w) => w.y > 0 && overlap(b, w)));
}
// Stop at the first solid face along this axis, even if the step spans a thin panel
// or a bone grazes the face with tiny negative numerical drift.
function wallGap(
  p: Actor,
  axis: "x" | "z",
  direction: number,
) {
  const across = axis === "x" ? "z" : "x";
  const width = axis === "x" ? "w" : "d";
  const depth = axis === "x" ? "d" : "w";
  const blocks = world(p.mapId).nearby(p.x, p.z);
  let gap = Infinity;
  for (const b of hull(p))
    for (const w of blocks) {
      if (
        w.y <= 0 ||
        Math.abs(w.y - b.y) * 2 >= w.h + b.h ||
        Math.abs(w[across] - b[across]) * 2 >= w[depth] + b[depth]
      )
        continue;
      const ahead = direction * (w[axis] - b[axis]);
      if (ahead <= 0) continue;
      const distance = ahead - (w[width] + b[width]) / 2;
      gap = Math.min(gap, Math.max(0, distance));
    }
  return gap;
}
const contactSlop = 0.0001;
export function movePlayer(
  p: Actor,
  input: Motion | undefined,
  others: (Body & { caught: boolean })[],
  eye: Mobile | readonly Mobile[],
  dt: number,
) {
  const hunters = Array.isArray(eye) ? (eye as Mobile[]) : [eye as Mobile];
  // A stale input stops movement but keeps the stance: a late packet must not
  // stand a prone seeker back up or uncrouch a hider.
  const m = !input
    ? idle
    : (input.ttl -= dt) > 0
      ? input
      : { ...idle, prone: input.prone, crouch: input.crouch };
  const hider = "pose" in p;
  p.running = !!(m.run && (m.dx || m.dz) && !m.crouch && !p.prone);
  if (
    p.ground &&
    p.y === 0 &&
    !p.climbing &&
    !m.jump &&
    !m.dx &&
    !m.dz &&
    p.crouch === m.crouch &&
    p.prone === !!m.prone
  ) {
    p.held = false;
    return;
  }
  const colliders = others
    .filter((d) => !Object.is(d, p) && !d.caught)
    .flatMap(parts);
  const bad = () =>
    obstructed(p) ||
    hull(p).some((b) => colliders.some((c) => overlap(b, c))) ||
    (hider &&
      hunters.some(
        (h) =>
          Math.abs(p.y - h.y) < 1.48 && Math.hypot(p.x - h.x, p.z - h.z) < 0.86,
      ));
  if (!hider && !p.climbing && !!m.prone !== p.prone) {
    p.prone = !!m.prone;
    if (bad()) p.prone = !p.prone;
  }
  const crouch = !p.prone && m.crouch && !p.climbing;
  if (crouch !== p.crouch) {
    p.crouch = crouch;
    if (bad()) p.crouch = !crouch;
  }
  if (p.climbing && m.dx * p.gripX + m.dz * p.gripZ < 0) p.climbing = false;
  if (p.ground && !p.prone && m.jump && !p.held && !p.climbing) {
    p.vy = 5.65;
    p.ground = false;
  }
  p.held = m.jump;
  if (hider && (m.dx || m.dz) && !p.climbing) {
    const old = p.turn;
    p.turn = ((Math.atan2(m.dx, m.dz) * 2) / Math.PI + 4) % 4;
    if (bad()) p.turn = old;
  } else if (!hider && (m.dx || m.dz) && !p.climbing) {
    p.facing = Math.atan2(m.dx, -m.dz);
  }
  const speed = p.prone
    ? 0.92
    : p.climbing
      ? 1.45
      : p.crouch
        ? 1.35
        : m.run
          ? 4.65
          : 2.85;
  const startX = p.x,
    startZ = p.z;
  for (const axis of ["x", "z"] as const) {
    const step = (axis === "x" ? m.dx : m.dz) * speed * dt;
    if (!step) continue;
    const old = p[axis];
    const direction = Math.sign(step);
    const gap = wallGap(p, axis, direction);
    const blocked = gap <= Math.abs(step) + contactSlop;
    if (blocked && p.ground && !p.prone && !m.jump) {
      const foot = p.y;
      const stair = world(p.mapId)
        .nearby(p.x, p.z)
        .find(
          (b) =>
            b.step &&
            b.y + b.h / 2 > foot + 0.005 &&
            b.y + b.h / 2 <= foot + 0.205 &&
            Math.abs(p.x - b.x) < b.w / 2 + 0.25 &&
            Math.abs(p.z - b.z) < b.d / 2 + 0.35,
        );
      if (stair) {
        p.y = stair.y + stair.h / 2 + 0.0001;
        if (!bad() && wallGap(p, axis, direction) > Math.abs(step)) {
          p[axis] += step;
          if (!bad()) continue;
          p[axis] = old;
        }
        p.y = foot;
      }
    }
    p[axis] += blocked ? direction * Math.max(0, gap - contactSlop) : step;
    if (bad()) {
      p[axis] = old;
      continue;
    }
    if (
      blocked &&
      !p.prone &&
      (m.jump || (p.vy > 0 && !m.run))
    ) {
      p.climbing = true;
      p.ground = false;
      p.gripX = axis === "x" ? Math.sign(step) * 0.1 : 0;
      p.gripZ = axis === "z" ? Math.sign(step) * 0.1 : 0;
    }
  }
  if (p.climbing) {
    const axis = p.gripX ? "x" : "z";
    const direction = Math.sign(p.gripX || p.gripZ);
    const gap = wallGap(p, axis, direction);
    const pushingIntoWall = m.dx * p.gripX + m.dz * p.gripZ > 0;
    if (gap > 0.1 && !(m.jump && pushingIntoWall && gap <= 0.35)) {
      p.climbing = false;
    } else {
      // A change of pose, curved prop or recessed wall can shift the contact face.
      const old = p[axis];
      const pull = Math.min(Math.max(0, gap - contactSlop), 0.12);
      p[axis] += direction * pull;
      if (bad()) {
        p[axis] = old;
        p.climbing = false;
      } else {
        const descend = m.crouch || (m.run && !m.jump);
        p.vy = (Number(m.jump) - Number(descend)) * 1.55;
      }
    }
  }
  if (p.ground && !p.climbing && !p.prone)
    p.steps += stepProgress(p.x - startX, p.z - startZ, p.running, p.crouch);
  if (!p.climbing) p.vy = Math.max(-9, p.vy - 13.5 * dt);
  if (!p.vy) return;
  const totalDy = p.vy * dt;
  // Substep fast vertical motion so tiny 0.5x Petit poses cannot tunnel through thin 0.06 m slabs.
  const substeps = Math.max(1, Math.ceil(Math.abs(totalDy) / 0.05));
  const stepDy = totalDy / substeps;
  for (let s = 0; s < substeps; s++) {
    const previous = p.y;
    p.y += stepDy;
    if (p.y <= 0 || bad()) {
      // When climbing up past a small protruding trim, wall cap, column ring, roof eave or lip
      // (<= 0.32 m), smoothly glide outward away from the wall face instead of snagging!
      if (p.climbing && stepDy > 0 && p.y > 0) {
        const gripAxis: "x" | "z" = p.gripX ? "x" : "z";
        const gripDir = Math.sign(p.gripX || p.gripZ);
        const origPos = p[gripAxis];
        const backSpace = wallGap(p, gripAxis, -gripDir);
        let cleared = false;
        for (const shift of [0.025, 0.05, 0.08, 0.12, 0.16, 0.2, 0.24, 0.28, 0.32]) {
          if (shift > backSpace - contactSlop) break;
          p[gripAxis] = origPos - gripDir * shift;
          if (!bad() && wallGap(p, gripAxis, gripDir) <= 0.12) {
            cleared = true;
            break;
          }
        }
        if (cleared) continue;
        p[gripAxis] = origPos;
      }
      if (p.y <= 0) p.y = 0;
      else {
        // Land flush on thin shelves even when the frame spans their top surface.
        let free = previous,
          blocked = p.y;
        for (let i = 0; i < 8; i++) {
          p.y = (free + blocked) / 2;
          if (bad()) blocked = p.y;
          else free = p.y;
        }
        p.y = free;
      }
      p.ground = p.vy < 0;
      if (p.ground) p.climbing = false;
      p.vy = 0;
      return;
    }
  }
  p.ground = false;
}
