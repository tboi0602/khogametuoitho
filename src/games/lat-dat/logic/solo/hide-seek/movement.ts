import { flagBase } from "../maps/school/plan";
import type { Position, walkSpace } from "../maps/school/walk";
import type { Input } from "../../ragdoll/pilot";

export type Campus = ReturnType<typeof walkSpace>;
export type Pose = Position & { yaw: number; pitch: number };
export type Controls = Input;

/** Uniform doll scale in THCS Nguyễn Thái Bình so the character matches the teacher NPC (~1.85m). */
export const SCHOOL_DOLL_SCALE = 0.76;
export const eyeHeight = 1.52 * SCHOOL_DOLL_SCALE;
export const idle: Controls = {
  mx: 0,
  mz: 0,
  yaw: Math.PI,
  pitch: -0.16,
  jump: false,
  sprint: false,
  crouch: false,
  left: false,
  right: false,
};

/** Exact coordinates around the courtyard Flagpole (`flagBase` at x=0, z=-5.5). */
export const FLAGPOLE_CENTER = { x: flagBase.x, z: flagBase.z };
export const SEEKER_COUNT_SPOT: Pose = { x: flagBase.x, y: 0.05, z: flagBase.z + 3.05, yaw: Math.PI, pitch: -0.1 };
export const FLAG_DEPOSIT_AUTO_RADIUS = 3.9;
export const FLAG_DEPOSIT_MANUAL_RADIUS = 5.2;
export const RESCUE_TOUCH_RADIUS = 1.78;
export const CARRY_RAM_RADIUS = 1.65;

/** Ring of visible ground-level captive spots right around the front/sides of the Flagpole base. */
export const FLAGPOLE_CAPTIVE_SLOTS: readonly { at: readonly [number, number, number]; yaw: number }[] = [
  { at: [-2.2, 0.04, flagBase.z + 3.1], yaw: 0.25 },
  { at: [2.2, 0.04, flagBase.z + 3.1], yaw: -0.25 },
  { at: [0, 0.04, flagBase.z + 3.45], yaw: 0 },
  { at: [-3.95, 0.04, flagBase.z + 1.5], yaw: 0.9 },
  { at: [3.95, 0.04, flagBase.z + 1.5], yaw: -0.9 },
  { at: [-3.95, 0.04, flagBase.z - 1.5], yaw: 2.1 },
  { at: [3.95, 0.04, flagBase.z - 1.5], yaw: -2.1 },
  { at: [-2.1, 0.04, flagBase.z - 3.1], yaw: Math.PI - 0.3 },
  { at: [2.1, 0.04, flagBase.z - 3.1], yaw: -Math.PI + 0.3 },
];

export function flatDistance(a: { x: number; z: number }, b: { x: number; z: number }) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

export function nearFlagpole(p: { x: number; y: number; z: number }, radius = FLAG_DEPOSIT_MANUAL_RADIUS) {
  return p.y < 2.4 && flatDistance(p, FLAGPOLE_CENTER) <= radius;
}

/** Raycast from character's eyes using Lật Đật's native yaw (+Z at yaw=0, +X at yaw=+PI/2). */
export function aimedPanel(space: Campus, p: Pose) {
  const c = Math.cos(p.pitch);
  return space.target(
    { x: p.x, y: p.y + eyeHeight, z: p.z },
    { x: Math.sin(p.yaw) * c, y: Math.sin(p.pitch), z: Math.cos(p.yaw) * c },
    p,
  );
}

/**
 * Returns the directly aimed interactable panel, or falls back to the closest door/window/cupboard
 * within comfortable arm reach so players ALWAYS see a visible `[E]` button near interactables.
 */
export function nearbyPanel(space: Campus, p: Pose) {
  const direct = aimedPanel(space, p);
  if (direct) return direct;
  let best: (typeof space.panels)[number] | undefined;
  let bestScore = Infinity;
  const fx = Math.sin(p.yaw),
    fz = Math.cos(p.yaw);
  for (const s of space.panels) {
    if (s.style === "drawer" || s.style === "display") continue;
    if (Math.abs(s.y - s.height / 2 - p.y) > 1.55) continue;
    const dx = s.x - p.x,
      dz = s.z - p.z;
    const dist = Math.hypot(dx, dz);
    const maxR = Math.min(3.1, s.width * 0.5 + 1.85);
    if (dist > maxR) continue;
    const dot = dist > 0.25 ? (dx * fx + dz * fz) / dist : 1;
    if (dot < -0.15) continue;
    const score = dist - dot * 0.55;
    if (score < bestScore) {
      bestScore = score;
      best = s;
    }
  }
  return best;
}

export function insideClosed(space: Campus, p: Position) {
  const cabinet = space.hidingPlace(p);
  return !!cabinet && space.panels.some((s) => s.cabinet === cabinet && s.fraction < 0.55);
}

export function inReach(space: Campus, seeker: Pose, target: Position) {
  const x = target.x - seeker.x;
  const z = target.z - seeker.z;
  const distance = Math.hypot(x, z);
  if (Math.abs(target.y - seeker.y) > 1.35 || distance > 2.35) return false;
  if (distance > 0.55 && x * Math.sin(seeker.yaw) + z * Math.cos(seeker.yaw) < distance * 0.45) return false;
  return (
    !insideClosed(space, target) &&
    space.clearSight({ x: seeker.x, y: seeker.y + eyeHeight, z: seeker.z }, { x: target.x, y: target.y + 1.05, z: target.z })
  );
}
