import { add, clampLength, lookDirection, qMul, qPitch, qRoll, qYaw, right, rotate, scale, sub, v3, type V3 } from "../math";
import { driveOrientation } from "./drive";
import { ARM_SCALE, HAND_LOCAL, SIDE, shoulderLocal, type Side } from "./anatomy";
import type { Ragdoll } from "./body";
import type { Pilot } from "./pilot";

const REACH = 0.62 * ARM_SCALE;
const FREE = { stiffness: 260, damping: 22, max: 230 };
const CARRYING = { stiffness: 950, damping: 68, max: 340 };
// Strong enough for two hands to lift the whole doll (≈590 N) — this is what makes climbing work.
const GRIPPING = { stiffness: 2200, damping: 160, max: 720 };

export const lowerArm = (side: Side) => (side === "L" ? "lowerArmL" : "lowerArmR");

export function handPoint(doll: Ragdoll, side: Side): V3 {
  const arm = doll.part(lowerArm(side));
  return add(arm.translation(), rotate(arm.rotation(), v3(...HAND_LOCAL)));
}

/** Where a reaching hand wants to be: in front of its shoulder, along the camera's look direction. */
export function reachTarget(doll: Ragdoll, pilot: Pilot, side: Side, length = REACH): V3 {
  const chest = doll.part("chest");
  const shoulder = add(chest.translation(), rotate(chest.rotation(), v3(...shoulderLocal(side))));
  const { yaw, pitch, mz } = pilot.input;
  const wing = (pilot.grips[side]?.body.userData as {wing?: string}|undefined)?.wing;
  const dir = lookDirection(yaw, wing ? 1.15 : pitch);
  // Hauling up while walking forward: the hands push back past the body so the torso rolls over the hold.
  if (!wing && pilot.grips[side] && !pilot.grips[side]?.carried && pitch < -0.3 && mz > 0) {
    const flip = 1 - 3.2 * mz * Math.min(1, -pitch);
    dir.x *= flip;
    dir.z *= flip;
  }
  return add(add(shoulder, scale(dir, length)), scale(right(yaw), -SIDE[side] * 0.12));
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
  const chest = doll.part("chest");
  const hand = handPoint(doll, side);
  const gains = pilot.grips[side]?.carried ? CARRYING : pilot.grips[side] ? GRIPPING : FREE;
  const relative = sub(arm.velocityAtPoint(hand), chest.linvel());
  // A gripping arm locks straight (slightly past rest length) so pushing down lifts the shoulders above the hold.
  const target = reachTarget(doll, pilot, side, pilot.grips[side] ? REACH + 0.14 : REACH);
  const force = clampLength(sub(scale(sub(target, hand), gains.stiffness), scale(relative, gains.damping)), gains.max);
  const impulse = scale(force, dt);
  arm.applyImpulseAtPoint(impulse, hand, true);
  chest.applyImpulse(scale(impulse, -1), true);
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
  const brace = pilot.recovery.phase === "rising" ? Math.max(0, 1 - pilot.recovery.elapsed * 2) : 0;
  const amplitude = Math.min(ARM_SWING_MAX, speed * ARM_SWING);
  // The free arm already lags behind its target through inertia.
  const phase = pilot.gait;
  const swing = -brace * 1.05 + Math.sin(phase) * amplitude * SIDE[side];
  const spread = SIDE[side] * (0.14 + 0.08 * Math.abs(swing));
  const upper = qMul(qYaw(pilot.facing), qMul(qPitch(swing), qRoll(spread)));
  const upperName = side === "L" ? "upperArmL" : "upperArmR";
  const arm = doll.part(upperName);
  driveOrientation(arm, upper, SHOULDER, dt, doll.part("chest"));
  // Follow the actual upper arm, not its target. The hand trails the swing
  // and the elbow folds a little as it comes forward.
  const bend = 0.14 + amplitude * (0.23 - 0.18 * Math.sin(phase - 0.55) * SIDE[side]);
  driveOrientation(doll.part(lowerArm(side)), qMul(arm.rotation(), qPitch(-bend)), ELBOW, dt, arm);
}
