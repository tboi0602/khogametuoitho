import { qMul, qPitch, qRoll, qYaw, rotate, v3, wrapAngle, type Q, type V3 } from "../../math";
import { JOINTS, PART_INDEX, PARTS, STAND_HEIGHT } from "../../ragdoll/anatomy";
import { LEAN, SWAY } from "../../ragdoll/balance";
import { computeSitFrame, type SitPhase } from "../../ragdoll/sit-pose";
import {
  CADENCE,
  CADENCE_PER_SPEED,
  GRIP,
  GROUND_ACCEL,
  MAX_TURN_SPEED,
  STEP_AMP,
  STEP_AMP_MAX,
  TURN_RATE,
  WALK_SPEED,
} from "../../ragdoll/stride";
import { packRotation } from "../../snapshot";
import { FLOOR2_Y, type MuseumSpec } from "../maps/museum";

/**
 * Spring-damper physical state matching real player Lật Đật dolls (`balance.ts` + `stride.ts` + `arms.ts`):
 * gives Visitor NPCs authentic waddling bounce, turn-banking lean, loose arm pendulum swing,
 * natural look-ahead head rotation, and organic wobble when bumped by players — at locked 60 FPS!
 */
export type VisitorMotion = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  gait: number;
  speed: number;
  /** Vertical pelvis spring displacement & velocity (matches `balance.ts` SPRING/DAMPER!) */
  bobY: number;
  bobVy: number;
  /** Torso pitch & roll inertia springs (lean into acceleration, stairs, turns & player bumps!) */
  leanPitch: number;
  leanPitchV: number;
  leanRoll: number;
  leanRollV: number;
  /** Smooth neck turn looking ahead into turns (`NECK_TURN` from `balance.ts`) */
  headYawOff: number;
  headYawOffV: number;
  /** Pending bump wobble impulses when brushed by players */
  bumpRoll: number;
  bumpPitch: number;
  /** Stair climb slope (-1 descending, 0 flat, +1 ascending) */
  slope: number;
};

const clamp = (v: number, lim: number) => Math.max(-lim, Math.min(lim, v));

const PELVIS_SPRING = 210;
const PELVIS_DAMPER = 22;
const LEAN_SPRING = 95;
const LEAN_DAMPER = 13;
const HEAD_SPRING = 72;
const HEAD_DAMPER = 12;

// Precompute parent->joint and joint->child offsets directly from shared `anatomy.ts`!
const JOINT_META = JOINTS.map(([child, parent, pivot]) => {
  const cIdx = PART_INDEX[child];
  const pIdx = PART_INDEX[parent];
  const pAt = PARTS[pIdx].at;
  const cAt = PARTS[cIdx].at;
  return {
    cIdx,
    pIdx,
    fromParent: v3(pivot[0] - pAt[0], pivot[1] - pAt[1], pivot[2] - pAt[2]),
    toChild: v3(cAt[0] - pivot[0], cAt[1] - pivot[1], cAt[2] - pivot[2]),
  };
});

/** Exact floor or staircase height at `(x, z)` so zero-lag visitors ascend/descend smoothly without tripping! */
export function museumSurfaceY(x: number, z: number, currentY: number, spec: MuseumSpec): number {
  const { stair } = spec;
  const onStairX = Math.abs(Math.abs(x) - stair.xOffset) <= stair.width / 2 + 0.55;
  if (onStairX && z >= stair.zTop - 0.3 && z <= stair.zBottom + 0.3) {
    const frac = Math.max(0, Math.min(1, (stair.zBottom - z) / stair.run));
    return frac * FLOOR2_Y;
  }
  return currentY >= FLOOR2_Y * 0.5 ? FLOOR2_Y : 0;
}

/**
 * Integrates one Visitor NPC using the EXACT SAME `stride.ts` / `balance.ts` acceleration, grip,
 * turn rate, cadence, vertical pelvis suspension, turn-banking lean, and bump wobble as real players!
 */
export function stepVisitorMotion(
  m: VisitorMotion,
  targetDir: { x: number; z: number } | null,
  desiredYaw: number,
  speedScale: number,
  spec: MuseumSpec,
  dt: number,
  crowdPush: { x: number; z: number },
  bumpPush: { x: number; z: number } = { x: 0, z: 0 },
  allowWcStall = false,
) {
  const prevYaw = m.yaw;
  const yawDiff = wrapAngle(desiredYaw - m.yaw);
  const yawDelta = clamp(yawDiff * TURN_RATE, MAX_TURN_SPEED) * dt;
  m.yaw = wrapAngle(m.yaw + yawDelta);
  const yawRate = dt > 1e-4 ? yawDelta / dt : 0;

  const prevVx = m.vx;
  const prevVz = m.vz;
  const targetSpeed = targetDir ? WALK_SPEED * speedScale : 0;
  const wantX = (targetDir ? targetDir.x * targetSpeed : 0) + crowdPush.x + bumpPush.x;
  const wantZ = (targetDir ? targetDir.z * targetSpeed : 0) + crowdPush.z + bumpPush.z;
  const limit = GROUND_ACCEL * dt;
  m.vx += clamp((wantX - m.vx) * GRIP * dt, limit);
  m.vz += clamp((wantZ - m.vz) * GRIP * dt, limit);

  const prevY = m.y;
  m.x += m.vx * dt;
  m.z += m.vz * dt;

  // Keep cleanly inside main gallery + East annexes (WC hall, Dining Hall, Kitchen) and off furniture/pedestals
  const onF1 = m.y < 2.2;
  const inWcArch = onF1 && m.x > spec.halfW - 1.1 && Math.abs(m.z - spec.wc.z) <= spec.wc.archHalfW + 0.6;
  const inWcRoom = onF1 && m.x > spec.halfW - 0.1 && m.z >= spec.wc.minZ && m.z <= spec.wc.maxZ;
  const inDiningArch = onF1 && m.x > spec.halfW - 1.1 && Math.abs(m.z - spec.dining.z) <= spec.dining.archHalfW + 0.6;
  const inDiningRoom = onF1 && m.x > spec.halfW - 0.1 && m.z >= spec.dining.minZ && m.z <= spec.dining.maxZ;
  const inKitchenRoom = inDiningRoom && m.x > spec.kitchen.minX - 0.6;
  const inKitchenArch = inDiningRoom && Math.abs(m.z - spec.kitchen.z) <= spec.kitchen.archHalfW + 0.5;

  const minX = -spec.halfW + 0.85;
  let maxX = spec.halfW - 0.85;
  let minZ = -spec.halfD + 0.85;
  let maxZ = spec.halfD - 0.85;
  if (inWcRoom || inWcArch) {
    maxX = allowWcStall ? spec.wc.maxX - 0.85 : spec.wc.stallFrontX - 0.55;
    if (m.x > spec.halfW + 0.1) {
      minZ = spec.wc.minZ + 1.15;
      maxZ = spec.wc.maxZ - 0.7;
    }
  } else if (inDiningRoom || inDiningArch) {
    maxX = inKitchenRoom || inKitchenArch ? spec.kitchen.maxX - 1.35 : spec.dining.maxX - 0.65;
    if (m.x > spec.halfW + 0.1) {
      minZ = spec.dining.minZ + (inKitchenRoom ? 1.3 : 0.7);
      maxZ = spec.dining.maxZ - (inKitchenRoom ? 1.3 : 0.7);
    }
  }
  m.x = Math.max(minX, Math.min(maxX, m.x));
  m.z = Math.max(minZ, Math.min(maxZ, m.z));

  // Keep cleanly outside the Dining Hall banquet table when walking in the Dining Room
  if (inDiningRoom && m.x < spec.dining.maxX) {
    const t = spec.dining.table;
    const hw = t.w / 2 + 0.55;
    const hd = t.d / 2 + 0.55;
    const dx = m.x - t.x;
    const dz = m.z - t.z;
    if (Math.abs(dx) < hw && Math.abs(dz) < hd) {
      if (hw - Math.abs(dx) < hd - Math.abs(dz)) {
        m.x = t.x + (dx >= 0 ? hw : -hw);
      } else {
        m.z = t.z + (dz >= 0 ? hd : -hd);
      }
    }
  }

  const up = m.y >= FLOOR2_Y * 0.5;
  const pedestals: readonly [number, number, number][] = up
    ? [[0, spec.halfD - spec.southBridgeD / 2, 1.45], ...spec.cafeTables.map((t): [number, number, number] => [t.x, t.z, 1.0])]
    : [
        [-spec.pedX, spec.pedZ, 1.55],
        [spec.pedX, spec.pedZ, 1.55],
        [0, spec.catPedZ, 1.5],
      ];
  for (const [px, pz, rad] of pedestals) {
    const ox = m.x - px;
    const oz = m.z - pz;
    const d = Math.hypot(ox, oz);
    if (d < rad && d > 1e-4) {
      m.x = px + (ox / d) * rad;
      m.z = pz + (oz / d) * rad;
    }
  }

  m.y = museumSurfaceY(m.x, m.z, m.y, spec);
  m.speed = Math.hypot(m.vx, m.vz);
  if (m.speed > 0.35) {
    m.gait += dt * (CADENCE + m.speed * CADENCE_PER_SPEED);
  }

  // Compute physical slope on staircases for realistic uphill forward lean & higher stepping!
  const dyRate = dt > 1e-4 ? (m.y - prevY) / dt : 0;
  m.slope += (clamp(dyRate * 0.75, 1) - m.slope) * Math.min(1, dt * 8);

  // Project horizontal acceleration & player bump into doll's local forward/right frame for Lật Đật spring wobble!
  const sinY = Math.sin(prevYaw);
  const cosY = Math.cos(prevYaw);
  const ax = dt > 1e-4 ? (m.vx - prevVx) / dt : 0;
  const az = dt > 1e-4 ? (m.vz - prevVz) / dt : 0;
  const localAccelFwd = ax * sinY + az * cosY;
  const localAccelSide = ax * cosY - az * sinY;

  const bumpMag = Math.hypot(bumpPush.x, bumpPush.z);
  if (bumpMag > 0.1) {
    const bFwd = bumpPush.x * sinY + bumpPush.z * cosY;
    const bSide = bumpPush.x * cosY - bumpPush.z * sinY;
    m.leanPitchV += clamp(bFwd * 2.1, 4.5) * dt * 14;
    m.leanRollV += clamp(-bSide * 2.4, 5.2) * dt * 14;
    m.bobVy -= Math.min(1.6, bumpMag * 0.45) * dt * 10;
  }

  // 1. Vertical pelvis suspension spring (`balance.ts` SPRING/DAMPER)
  const walking = Math.min(1, m.speed / 2);
  const targetBob = 0.048 * Math.cos(2 * m.gait) * walking - Math.abs(m.slope) * 0.03;
  m.bobVy += (PELVIS_SPRING * (targetBob - m.bobY) - PELVIS_DAMPER * m.bobVy) * dt;
  m.bobY = clamp(m.bobY + m.bobVy * dt, 0.14);

  // 2. Torso pitch spring (forward lean from speed + acceleration inertia + uphill/downhill stair pitch!)
  const targetPitch = Math.min(m.speed, 4) * LEAN + clamp(localAccelFwd * 0.022, 0.16) + m.slope * 0.14;
  m.leanPitchV += (LEAN_SPRING * (targetPitch - m.leanPitch) - LEAN_DAMPER * m.leanPitchV) * dt;
  m.leanPitch = clamp(m.leanPitch + m.leanPitchV * dt, 0.48);

  // 3. Torso roll spring (waddling counter-sway + smooth centripetal bank into turns + lateral jostle!)
  const targetRoll =
    -0.19 * Math.sin(m.gait - 0.55) * walking -
    clamp(yawRate * m.speed * 0.042, 0.22) +
    clamp(localAccelSide * 0.018, 0.14);
  m.leanRollV += (LEAN_SPRING * (targetRoll - m.leanRoll) - LEAN_DAMPER * m.leanRollV) * dt;
  m.leanRoll = clamp(m.leanRoll + m.leanRollV * dt, 0.52);

  // 4. Head look-ahead spring (`NECK_TURN` looking smoothly toward upcoming turns just like players!)
  const targetHeadOff = clamp(yawDiff * 0.72, 0.75);
  m.headYawOffV += (HEAD_SPRING * (targetHeadOff - m.headYawOff) - HEAD_DAMPER * m.headYawOffV) * dt;
  m.headYawOff = clamp(m.headYawOff + m.headYawOffV * dt, 0.85);
}

export type VisitorPoseSpec =
  | { kind: "walk" }
  | { kind: "panic" }
  | { kind: "admire" }
  | {
      kind: "sit";
      at: readonly [number, number, number];
      yaw: number;
      phase: SitPhase;
      progress: number;
      from: readonly [number, number, number];
      fromYaw: number;
    }
  | { kind: "dance" };

/**
 * Packs all 11 Lật Đật ragdoll body parts into the exact `BODY_STRIDE` network snapshot format
 * using spring-damped `balance.ts` wobble, `stride.ts` leg kinematics, and the SHARED `computeSitFrame`
 * sit-down / hold / stand-up animation so Visitor NPCs move & sit 100% identically to real players!
 */
export function packVisitorBodies(m: VisitorMotion, pose: VisitorPoseSpec, seconds: number): number[] {
  const pos: V3[] = Array.from({ length: PARTS.length }, () => v3());
  const rot: Q[] = Array.from({ length: PARTS.length }, () => qYaw(0));

  const setJoint = (jIdx: number, worldRot: Q) => {
    const meta = JOINT_META[jIdx];
    const pPos = pos[meta.pIdx];
    const pRot = rot[meta.pIdx];
    const jointWorld = rotate(pRot, meta.fromParent);
    const childOff = rotate(worldRot, meta.toChild);
    rot[meta.cIdx] = worldRot;
    pos[meta.cIdx] = {
      x: pPos.x + jointWorld.x + childOff.x,
      y: pPos.y + jointWorld.y + childOff.y,
      z: pPos.z + jointWorld.z + childOff.z,
    };
  };

  if (pose.kind === "sit") {
    // EXACT shared 3-phase sitting animation (`down` -> `hold` -> `up`) matching human players 1:1!
    const f = computeSitFrame(pose, seconds);
    pos[PART_INDEX.pelvis] = f.pelvisPos;
    rot[PART_INDEX.pelvis] = f.pelvisRot;
    setJoint(0, f.chestRot);
    setJoint(1, f.headRot);
    setJoint(2, f.upperArmL);
    setJoint(3, f.lowerArmL);
    setJoint(4, f.upperArmR);
    setJoint(5, f.lowerArmR);
    setJoint(6, f.thighRot);
    setJoint(7, f.shinRot);
    setJoint(8, f.thighRot);
    setJoint(9, f.shinRot);
  } else {
    const isPanic = pose.kind === "panic";
    const walking = pose.kind === "walk" || isPanic ? Math.min(1, m.speed / 2) : 0;
    const g = m.gait;
    const yaw = m.yaw;
    const beat = seconds * 7.6;
    const groove = Math.sin(beat);
    const dBounce = Math.abs(groove);
    const panicWave = Math.sin(seconds * 13.5 + g * 0.4);
    const base = pose.kind === "dance" ? qYaw(yaw + Math.sin(beat * 0.5) * 0.28) : qYaw(yaw);

    // 0. Pelvis — real spring-damped vertical bounce & heavy waddling hip sway!
    const sway =
      pose.kind === "dance"
        ? groove * 0.14
        : Math.sin(g) * SWAY * (isPanic ? 1.32 : 1) * walking + m.leanRoll * 0.22;
    const pelvY = pose.kind === "walk" || isPanic ? m.y + STAND_HEIGHT + m.bobY : m.y + STAND_HEIGHT;
    pos[PART_INDEX.pelvis] = v3(m.x, pelvY, m.z);
    rot[PART_INDEX.pelvis] = qMul(base, qMul(qPitch(m.leanPitch * 0.25), qRoll(sway)));

    // 1. Chest — spring-damped forward lean, stair tilt, turn-banking & panic wobble!
    const chestPitch = pose.kind === "dance" ? -0.08 * dBounce : m.leanPitch + (isPanic ? 0.12 : 0);
    const chestRoll = pose.kind === "dance" ? groove * 0.24 : m.leanRoll + (isPanic ? panicWave * 0.14 : 0);
    setJoint(0, qMul(base, qMul(qPitch(chestPitch), qRoll(chestRoll))));

    // 2. Head — smooth look-ahead into corners (or frantic side-to-side glance during panic!)
    const headBase = pose.kind === "walk" || isPanic ? qYaw(yaw + m.headYawOff + (isPanic ? panicWave * 0.26 : 0)) : base;
    const headRot =
      pose.kind === "admire"
        ? qMul(base, qMul(qPitch(-0.38 + 0.05 * Math.sin(seconds * 1.5)), qRoll(0.08 * Math.sin(seconds * 1.05))))
        : pose.kind === "dance"
          ? qMul(base, qMul(qPitch(0.16 * Math.sin(beat * 2)), qRoll(-groove * 0.18)))
          : qMul(headBase, qMul(qPitch(0.05 + m.slope * 0.08), qRoll(-0.13 * Math.sin(g - 1) * walking - m.leanRoll * 0.35)));
    setJoint(1, headRot);

    // 3–6. Arms — loose springy player arm swing (or BOTH ARMS FLAILING HIGH OVERHEAD in panic!)
    if (pose.kind === "admire") {
      const uL = qMul(base, qMul(qPitch(-0.28), qRoll(0.16)));
      setJoint(2, uL);
      setJoint(3, qMul(uL, qPitch(-0.92)));
      const uR = qMul(base, qMul(qPitch(-0.92), qRoll(0.18)));
      setJoint(4, uR);
      setJoint(5, qMul(uR, qPitch(-1.95)));
    } else if (pose.kind === "dance") {
      const uL = qMul(base, qMul(qPitch(-2.2 + groove * 0.72), qRoll(0.55 + groove * 0.25)));
      setJoint(2, uL);
      setJoint(3, qMul(uL, qPitch(-0.65 - 0.35 * dBounce)));
      const uR = qMul(base, qMul(qPitch(-2.2 - groove * 0.72), qRoll(-0.55 + groove * 0.25)));
      setJoint(4, uR);
      setJoint(5, qMul(uR, qPitch(-0.65 - 0.35 * (1 - dBounce))));
    } else if (isPanic) {
      // Cartoon museum-alarm panic: BOTH arms thrown high overhead flailing wildly while sprinting!
      const uL = qMul(base, qMul(qPitch(-2.72 + panicWave * 0.42), qRoll(0.45 + panicWave * 0.28)));
      setJoint(2, uL);
      setJoint(3, qMul(uL, qPitch(-0.35 - Math.abs(panicWave) * 0.4)));
      const uR = qMul(base, qMul(qPitch(-2.72 - panicWave * 0.42), qRoll(-0.45 + panicWave * 0.28)));
      setJoint(4, uR);
      setJoint(5, qMul(uR, qPitch(-0.35 - Math.abs(panicWave) * 0.4)));
    } else {
      const swing = Math.sin(g) * Math.min(0.48, m.speed * 0.19) * walking;
      const swayFlair = clamp(m.leanRoll * 0.55, 0.25);
      const uL = qMul(base, qMul(qPitch(0.08 + swing + m.leanPitch * 0.3), qRoll(0.12 + Math.max(0, swayFlair))));
      setJoint(2, uL);
      setJoint(3, qMul(uL, qPitch(-0.2 - Math.max(0, -swing) * 0.38)));
      const uR = qMul(base, qMul(qPitch(0.08 - swing + m.leanPitch * 0.3), qRoll(-0.12 + Math.min(0, swayFlair))));
      setJoint(4, uR);
      setJoint(5, qMul(uR, qPitch(-0.2 - Math.max(0, swing) * 0.38)));
    }

    // 7–10. Legs — exact `stride.ts` `swingLegs` + higher knee lift on staircases & panic sprints!
    if (pose.kind === "dance") {
      const tL = qMul(base, qPitch(-0.35 * Math.max(0, groove)));
      const tR = qMul(base, qPitch(-0.35 * Math.max(0, -groove)));
      setJoint(6, tL);
      setJoint(7, qMul(tL, qPitch(0.35 * Math.max(0, groove))));
      setJoint(8, tR);
      setJoint(9, qMul(tR, qPitch(0.35 * Math.max(0, -groove))));
    } else if (m.speed > 0.35 && (pose.kind === "walk" || isPanic)) {
      const amp = Math.min(STEP_AMP_MAX, m.speed * STEP_AMP) * (1 + Math.abs(m.slope) * 0.28);
      const stairLift = Math.max(0, m.slope) * 0.22;
      const s = Math.sin(g);
      const tL = qMul(base, qPitch(-s * amp - stairLift * Math.max(0, s)));
      const tR = qMul(base, qPitch(s * amp - stairLift * Math.max(0, -s)));
      setJoint(6, tL);
      setJoint(7, qMul(tL, qPitch(Math.max(0, Math.cos(g)) * amp * 1.45 + stairLift * 0.35)));
      setJoint(8, tR);
      setJoint(9, qMul(tR, qPitch(Math.max(0, -Math.cos(g)) * amp * 1.45 + stairLift * 0.35)));
    } else {
      setJoint(6, base);
      setJoint(7, base);
      setJoint(8, base);
      setJoint(9, base);
    }
  }

  const out: number[] = [];
  for (let i = 0; i < PARTS.length; i++) {
    const p = pos[i];
    const q = rot[i];
    out.push(Math.round(p.x * 100), Math.round(p.y * 100), Math.round(p.z * 100), packRotation(q.x, q.y, q.z, q.w));
  }
  return out;
}
