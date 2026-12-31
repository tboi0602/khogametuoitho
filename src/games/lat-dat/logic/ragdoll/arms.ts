import { add, clampLength, lookDirection, qMul, qPitch, qRoll, qYaw, right, rotate, scale, sub, v3, wrapAngle, type V3 } from "../math";
import { driveOrientation } from "./drive";
import { ARM_LENGTH, ARM_SCALE, HAND_LOCAL, SIDE, shoulderLocal, type Side } from "./anatomy";
import type { Ragdoll } from "./body";
import type { Pilot } from "./pilot";

const REACH = 0.62 * ARM_SCALE;
const STRAIGHT_REACH = ARM_LENGTH;
const FREE = { stiffness: 260, damping: 22, max: 230 };
const REGRAB = { stiffness: 820, damping: 43, max: 265 };
const CARRYING = { stiffness: 950, damping: 68, max: 340 };
// Strong enough for two hands to lift the whole doll (≈590 N) with extra margin for the longer torso.
const GRIPPING = { stiffness: 2300, damping: 160, max: 780 };
// Straighten the elbow cleanly once the arm is raised toward the aim direction,
// while leaving the swing-up path flexible so arms clear nearby ledges and walls naturally.
const REACH_SHOULDER = { stiffness: 120, damping: 14, maxTorque: 10 };
const EXTEND_ELBOW = { stiffness: 460, damping: 34, maxTorque: 26 };
const CARRY_ELBOW = { stiffness: 150, damping: 16, maxTorque: 16 };
const TWO_HAND_ELBOW = { stiffness: 55, damping: 10, maxTorque: 12 };

export const lowerArm = (side: Side) => (side === "L" ? "lowerArmL" : "lowerArmR");
const upperArm = (side: Side) => (side === "L" ? "upperArmL" : "upperArmR");

/**
 * Progressive upward pitch curve: keep eye/ledge-level reach (<= 0.25 rad) exact
 * for climbing, then ramp smoothly so looking moderately up (~0.8 rad) reaches straight overhead.
 */
export const armPitch = (pitch: number) =>
  pitch <= 0.25 ? pitch : Math.min(1.48, 0.25 + (pitch - 0.25) * 2.0);

export function handPoint(doll: Ragdoll, side: Side): V3 {
  const arm = doll.part(lowerArm(side));
  return add(arm.translation(), rotate(arm.rotation(), scale(v3(...HAND_LOCAL), doll.scale)));
}

// The view can turn faster than the chest. Keep a held object in the
// forward arc and taper the lead to zero behind the player, so crossing
// +/- pi doesn't whip the hand from one shoulder to the other.
export function carryYaw(doll: Ragdoll, pilot: Pilot) {
  const ahead = rotate(doll.part("chest").rotation(), v3(0, 0, 1));
  const base = Math.hypot(ahead.x, ahead.z) < 0.25 ? pilot.facing : Math.atan2(ahead.x, ahead.z);
  const turn = wrapAngle(pilot.input.yaw - base);
  return base + Math.sign(turn) * Math.min(Math.abs(turn), 0.95, Math.PI - Math.abs(turn));
}

/** Where a reaching hand wants to be: in front of its shoulder, along the camera's look direction. */
export function reachTarget(doll: Ragdoll, pilot: Pilot, side: Side, length = REACH): V3 {
  const s = doll.scale;
  const chest = doll.part("chest");
  const shoulder = add(chest.translation(), rotate(chest.rotation(), scale(v3(...shoulderLocal(side)), s)));
  const { pitch, mz } = pilot.input;
  const grip = pilot.grips[side];
  if (pilot.climb && !grip?.carried) {
    const c = pilot.climb;
    if (c.phase === "reach") {
      const hand = handPoint(doll, side);
      // Lift away from the rough surface before pushing the palm in again.
      const gap = Math.min(0.38 * s, Math.max(-0.07 * s, (c.height - hand.y) * 1.25 - 0.13 * s));
      const depth = c.wall - c.dir.x * shoulder.x - c.dir.z * shoulder.z;
      const target = add(shoulder, scale(c.dir, depth - gap));
      target.y = c.height + 0.08 * s;
      return target;
    }
    const target = add(shoulder, scale(c.dir, 0.68 * s));
    target.y = shoulder.y - (c.phase === "mantle" ? 0.6 : 0.27) * s;
    return target;
  }
  const wing = (grip?.body.userData as { wing?: string } | undefined)?.wing;
  const movingGrip = !wing && grip?.body.isDynamic();
  const yaw = movingGrip ? carryYaw(doll, pilot) : pilot.input.yaw;
  const reachAngle = wing ? 1.15 : armPitch(pitch);
  const dir = lookDirection(yaw, reachAngle);
  // Hauling up while walking forward: the hands push back past the body so the torso rolls over the hold.
  if (!wing && grip && !movingGrip && pitch < -0.3 && mz > 0) {
    const flip = 1 - 3.2 * mz * Math.min(1, -pitch);
    dir.x *= flip;
    dir.z *= flip;
  }
  if (grip?.carried && pilot.grips.L?.body === pilot.grips.R?.body) {
    // Both hands pull on the same handle, with the second grip 15 cm farther along it.
    const middle = add(chest.translation(), rotate(chest.rotation(), v3(0, shoulderLocal(side)[1] * s, 0)));
    return add(middle, scale(dir, (length - 0.12) * s));
  }
  return add(add(shoulder, scale(dir, length * s)), scale(right(yaw), -SIDE[side] * 0.12 * s));
}

/**
 * Arm "muscle": a spring between hand and target, with the reaction applied to the chest.
 * With the hand gripping something, pulling the camera down moves the target below the hand,
 * so the reaction lifts the body — that is the climb.
 */
export function reach(doll: Ragdoll, pilot: Pilot, side: Side, dt: number) {
  const held = side === "L" ? pilot.input.left : pilot.input.right;
  if (!held || pilot.blocked[side]) return;
  const arm = doll.part(lowerArm(side));
  const upper = doll.part(upperArm(side));
  const chest = doll.part("chest");
  const hand = handPoint(doll, side);
  const grip = pilot.grips[side];
  const twoHanded = !!grip?.carried && pilot.grips.L?.body === pilot.grips.R?.body;
  const gains = grip?.carried ? CARRYING : grip ? GRIPPING : pilot.climb?.phase === "reach" ? REGRAB : FREE;
  const relative = sub(arm.velocityAtPoint(hand), chest.linvel());
  const pitch = pilot.input.pitch;
  const aimAngle = armPitch(pitch);
  const aimDir = lookDirection(pilot.input.yaw, aimAngle);
  const upperDir = rotate(upper.rotation(), v3(0, -1, 0));
  const dot = upperDir.x * aimDir.x + upperDir.y * aimDir.y + upperDir.z * aimDir.z;
  // Ramp extension smoothly once the upper arm has swung up toward the target (keeps ledge swing-up unblocked).
  const ext = Math.max(0, Math.min(1, (dot - 0.55) / 0.35));
  const reachDist = grip ? (twoHanded ? REACH : REACH + 0.14) : REACH + (STRAIGHT_REACH - REACH) * 0.7 * ext;
  const target = reachTarget(doll, pilot, side, reachDist);
  if (!grip && !pilot.climb && pitch >= 0.15) target.y += 0.08 * ext;
  const force = clampLength(sub(scale(sub(target, hand), gains.stiffness), scale(relative, gains.damping)), gains.max);
  const impulse = scale(force, dt);
  arm.applyImpulseAtPoint(impulse, hand, true);
  chest.applyImpulse(scale(impulse, -1), true);
  // Straighten the elbow cleanly once raised (or carrying); leave wall-climbing pull-ups free to bend.
  if (!grip && !pilot.climb && ext > 0.02) {
    const aimRot = qMul(qYaw(pilot.input.yaw), qPitch(-(Math.PI / 2 + aimAngle)));
    driveOrientation(
      upper,
      aimRot,
      { stiffness: REACH_SHOULDER.stiffness * ext, damping: REACH_SHOULDER.damping, maxTorque: REACH_SHOULDER.maxTorque * ext },
      dt,
      chest,
    );
    driveOrientation(
      arm,
      upper.rotation(),
      { stiffness: EXTEND_ELBOW.stiffness * ext, damping: EXTEND_ELBOW.damping, maxTorque: EXTEND_ELBOW.maxTorque * ext },
      dt,
      upper,
    );
  } else if (grip?.carried) {
    driveOrientation(arm, upper.rotation(), twoHanded ? TWO_HAND_ELBOW : CARRY_ELBOW, dt, upper);
  }
}

// Loose arms: weak enough that bumps and falls fling them about.
const SHOULDER = { stiffness: 46, damping: 5.5, maxTorque: 16 };
const ELBOW = { stiffness: 26, damping: 4.4, maxTorque: 9 };
/** Arm swing per m/s of walking speed, capped (rad). */
const ARM_SWING = 0.24, ARM_SWING_MAX = 0.61;

/**
 * A free arm (button not held) hangs down and swings against the leg on its side while walking,
 * with the forearm slightly bent forward.
 */
export function dangle(doll: Ragdoll, pilot: Pilot, side: Side, dt: number) {
  const held = side === "L" ? pilot.input.left : pilot.input.right;
  if ((held && !pilot.blocked[side]) || pilot.grips[side]) return;
  const v = doll.part("pelvis").linvel();
  const speed = pilot.grounded ? Math.hypot(v.x, v.z) : 0;
  const carrying=pilot.carrying?.[side];
  const brace = pilot.recovery.phase === "rising" ? Math.max(0, 1 - pilot.recovery.elapsed * 2) : 0;
  const amplitude = Math.min(ARM_SWING_MAX, speed * ARM_SWING);
  // The free arm already lags behind its target through inertia.
  const phase = pilot.gait;
  const swing = carrying ? -0.58 : -brace * 1.05 + Math.sin(phase) * amplitude * SIDE[side];
  const spread = SIDE[side] * (carrying ? 0.32 : 0.14 + 0.08 * Math.abs(swing));
  const upper = qMul(qYaw(pilot.facing), qMul(qPitch(swing), qRoll(spread)));
  const upperName = side === "L" ? "upperArmL" : "upperArmR";
  const arm = doll.part(upperName);
  driveOrientation(arm, upper, SHOULDER, dt, doll.part("chest"));
  // Follow the actual upper arm, not its target. The hand trails the swing
  // and the elbow folds a little as it comes forward.
  const bend = carrying ? 0.96 : 0.14 + amplitude * (0.23 - 0.18 * Math.sin(phase - 0.55) * SIDE[side]);
  driveOrientation(doll.part(lowerArm(side)), qMul(arm.rotation(), qPitch(-bend)), ELBOW, dt, arm);
}
