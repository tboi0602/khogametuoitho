import { qMul, qPitch, qRoll, qYaw, v3, wrapAngle, type Q, type V3 } from "../math";
import { STAND_HEIGHT } from "./anatomy";

export type SitPhase = "down" | "hold" | "up";

export const SIT_DOWN_TIME = 0.55;
export const STAND_UP_TIME = 0.45;
export const SEAT_APPROACH_DIST = 0.72;
export const SEATED_PELVIS_OFFSET = 0.84;
export const SEATED_FORWARD_OFFSET = 0.14;

export type SitPoseInput = {
  at: readonly [number, number, number];
  yaw: number;
  phase: SitPhase;
  /** 0..1 animation progress during `"down"` / `"up"`; ignored (`1`) during `"hold"`. */
  progress: number;
  /** World standing position `[x, floorY, z]` where the sit-down started (or stand-up finishes). */
  from: readonly [number, number, number];
  /** Standing facing yaw when starting to sit down (or facing direction when standing back up). */
  fromYaw: number;
  /** Optional world Y height of the seat cushion top so thighs rest flush on benches/chairs of any height. */
  seatTop?: number;
};

export type SitFrame = {
  pelvisPos: V3;
  yaw: number;
  pelvisRot: Q;
  chestRot: Q;
  headRot: Q;
  thighRot: Q;
  shinRot: Q;
  upperArmL: Q;
  lowerArmL: Q;
  upperArmR: Q;
  lowerArmR: Q;
};

const smoothstep = (t: number) => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Standing point cleanly in front of a toilet, velvet bench, dining chair, or cafe chair. */
export function seatApproachPoint(
  at: readonly [number, number, number],
  yaw: number,
  scale = 1,
): [number, number, number] {
  return [
    at[0] + Math.sin(yaw) * SEAT_APPROACH_DIST * scale,
    at[1],
    at[2] + Math.cos(yaw) * SEAT_APPROACH_DIST * scale,
  ];
}

/**
 * Shared 3-phase sitting choreography for BOTH Ragdoll Players and Visitor NPCs:
 * - `"down"`: smoothly steps to seat front, pivots around, leans forward, bends knees 90°, and settles ON TOP of the seat.
 * - `"hold"`: sits comfortably on top of the seat (`y = floorY + 0.84m * scale`) with thighs horizontal & shins vertical.
 * - `"up"`: leans forward, pushes off knees with arms, straightens legs, and stands smoothly in front of the seat.
 * ZERO teleporting!
 */
export function computeSitFrame(pose: SitPoseInput, time: number, scale = 1): SitFrame {
  const [sx, floorY, sz] = pose.at;
  const seatYaw = pose.yaw;
  const seatedX = sx + Math.sin(seatYaw) * SEATED_FORWARD_OFFSET * scale;
  const seatedZ = sz + Math.cos(seatYaw) * SEATED_FORWARD_OFFSET * scale;
  const seatedY =
    pose.seatTop !== undefined ? pose.seatTop + 0.245 * scale : floorY + SEATED_PELVIS_OFFSET * scale;

  const standX = pose.from[0];
  const standZ = pose.from[2];
  const standY = floorY + STAND_HEIGHT * scale;

  let seatedBlend = 1; // 0 = standing, 1 = seated
  let posBlend = 1; // 0 = at `from`, 1 = at `seated`
  let yaw = seatYaw;
  let bendSurge = 0; // forward torso lean arc while lowering / pushing up
  let squatDip = 0; // natural knee-bend vertical dip during transfer

  if (pose.phase === "down") {
    const t = Math.max(0, Math.min(1, pose.progress));
    // Step & turn first (0..0.55), then bend knees & lower smoothly onto cushion (0.28..1.0)
    posBlend = smoothstep(t / 0.82);
    const turnBlend = smoothstep(t / 0.58);
    yaw = wrapAngle(pose.fromYaw + wrapAngle(seatYaw - pose.fromYaw) * turnBlend);
    seatedBlend = smoothstep((t - 0.24) / 0.76);
    bendSurge = Math.sin(seatedBlend * Math.PI) * 0.34;
    squatDip = -Math.sin(seatedBlend * Math.PI) * 0.08;
  } else if (pose.phase === "up") {
    const t = Math.max(0, Math.min(1, pose.progress));
    // Lean forward & push off first (0..0.68), unbend legs & glide forward to standing spot (0.12..1.0)
    const rise = smoothstep(t);
    seatedBlend = 1 - rise;
    posBlend = 1 - smoothstep((t - 0.14) / 0.86);
    yaw = seatYaw;
    bendSurge = Math.sin(rise * Math.PI) * 0.38;
    squatDip = Math.sin(rise * Math.PI) * 0.05;
  }

  const px = lerp(standX, seatedX, posBlend);
  const pz = lerp(standZ, seatedZ, posBlend);
  const py = lerp(standY, seatedY, seatedBlend) + squatDip;
  const base = qYaw(yaw);

  const pelvisPitch = bendSurge * 0.28;
  const chestPitch = lerp(0.04, 0.06, seatedBlend) + bendSurge;
  const headPitch = -bendSurge * 0.35;
  const headRoll = seatedBlend > 0.85 ? 0.06 * Math.sin(time * 1.3) : 0;

  // Thighs fold smoothly 0 -> -1.54 rad (90° forward on top of seat); shins hang cleanly vertical (+0.08 rad)!
  const thighPitch = lerp(0, -1.54, seatedBlend) - bendSurge * 0.22;
  const shinPitch = lerp(0, 0.08, seatedBlend) + bendSurge * 0.35;

  // Arms swing forward slightly for balance while lowering/pushing up, then rest calmly on lap/knees!
  const armPush = bendSurge * 0.9;
  const upperPitch = lerp(0.06, -0.62, seatedBlend) - armPush;
  const lowerPitch = lerp(-0.18, -0.85, seatedBlend) + armPush * 0.55;

  const uL = qMul(base, qMul(qPitch(upperPitch), qRoll(lerp(0.11, 0.14, seatedBlend))));
  const uR = qMul(base, qMul(qPitch(upperPitch), qRoll(-lerp(0.11, 0.14, seatedBlend))));

  return {
    pelvisPos: v3(px, py, pz),
    yaw,
    pelvisRot: qMul(base, qPitch(pelvisPitch)),
    chestRot: qMul(base, qPitch(chestPitch)),
    headRot: qMul(base, qMul(qPitch(headPitch), qRoll(headRoll))),
    thighRot: qMul(base, qPitch(thighPitch)),
    shinRot: qMul(base, qPitch(shinPitch)),
    upperArmL: uL,
    lowerArmL: qMul(uL, qPitch(lowerPitch)),
    upperArmR: uR,
    lowerArmR: qMul(uR, qPitch(lowerPitch)),
  };
}
