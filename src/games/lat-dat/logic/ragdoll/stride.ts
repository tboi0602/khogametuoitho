import { add, forward, length, qMul, qPitch, qRoll, qYaw, right, scale, v3, wrapAngle, type V3 } from "../math";
import { TOTAL_MASS, type Side } from "./anatomy";
import { handPoint } from "./arms";
import { driveOrientation } from "./drive";
import type { Ragdoll } from "./body";
import type { Pilot } from "./pilot";

// Heavy, slightly sluggish walking: moderate top speed, gentle acceleration and a soft stop.
export const WALK_SPEED = 2.8;
const SPRINT_SPEED = 4.6;
const CROUCH_SPEED = 1.65;
export const GROUND_ACCEL = 9;
const SPRINT_ACCEL = 13;
/** How hard the ground grip corrects the velocity error each second (lower = more slide). */
export const GRIP = 6;
/** Turning rate toward the move direction (1/s). */
export const TURN_RATE = 6;
export const MAX_TURN_SPEED = 4.2;
/** Steps per second at rest and the extra per m/s of speed. */
export const CADENCE = 3.8;
export const CADENCE_PER_SPEED = 1.68;
/** Leg swing per m/s of speed and its cap (rad). */
export const STEP_AMP = 0.35;
export const STEP_AMP_MAX = 0.88;
const AIR_ACCEL = 2.2;
const CLIMB_ACCEL = 9;
const JUMP_SPEED = 4.6;
const JUMP_COOLDOWN = 0.55;
const LEG = { stiffness: 520, damping: 34, maxTorque: 260 };

/** Desired move direction in world space from camera-relative input (length ≤ 1). */
export function moveVector(pilot: Pilot): V3 {
  const { mx, mz, yaw } = pilot.input;
  const m = add(scale(forward(yaw), mz), scale(right(yaw), mx));
  const l = length(m);
  return l > 1 ? scale(m, 1 / l) : m;
}

/** Turns the doll, pushes the pelvis toward the walking speed, swings the legs and handles jumping. */
export function stride(doll: Ragdoll, pilot: Pilot, dt: number, time: number) {
  const pelvis = doll.part("pelvis");
  const move = moveVector(pilot);
  const reaching = pilot.input.left || pilot.input.right || pilot.pose?.kind === "uv-hold";
  const moving = length(move) > 0.1;
  if (reaching || moving) {
    // Strafe and backpedal relative to the camera. Alternating keys cannot
    // wind the heading through a full revolution or whip a hanging doll around.
    const target = pilot.input.yaw - (reaching ? 0 : pilot.input.mx * 0.78);
    const turn = wrapAngle(target - pilot.facing) * TURN_RATE;
    pilot.facing = wrapAngle(pilot.facing + clamp(turn, MAX_TURN_SPEED) * dt);
  }

  const v = pelvis.linvel();
  const crouching = !!pilot.input.crouch && pilot.grounded;
  const sprinting = !!pilot.input.sprint && !crouching;
  const targetSpeed = (crouching ? CROUCH_SPEED : sprinting ? SPRINT_SPEED : WALK_SPEED) * (pilot.speedScale ?? 1);
  const want = add(scale(move, targetSpeed), pilot.floorVelocity ?? v3());
  const control = pilot.recovery.phase === "fallen" ? 0 : pilot.recovery.phase === "rising" ? Math.min(1, pilot.recovery.elapsed * 2) : 1;
  const accel = pilot.grounded ? (pilot.ice ? 2.5 : sprinting ? SPRINT_ACCEL : GROUND_ACCEL) * control : AIR_ACCEL;
  const traction = pilot.ice ? 1.5 : GRIP;
  const dv = v3(want.x - v.x, 0, want.z - v.z);
  // On the ground we also brake; in the air we only add, so swings keep their momentum.
  const push = pilot.grounded ? dv : moving ? scale(move, AIR_ACCEL) : v3();
  const limit = accel * dt;
  const step = pilot.grounded ? v3(clamp(push.x * traction * dt, limit), 0, clamp(push.z * traction * dt, limit)) : scale(push, dt);
  // Hanging (holding on, feet off the ground), walking input pushes the chest so the torso can
  // tip over a ledge (mantle). The hands push the hold the other way: a ledge doesn't move, but
  // a crate carried through the air takes it all back, so holding something is never a way to
  // fly. With the feet down, a doll holding a crate just walks and drags it along.
  const holds = (["L", "R"] as Side[]).filter((side) => pilot.grips[side] && !pilot.grips[side]?.carried);
  const hanging = !pilot.flying && holds.length > 0 && !pilot.grounded;
  const mover = hanging ? doll.part("chest") : pelvis;
  const impulse = scale(hanging ? scale(move, CLIMB_ACCEL * dt) : pilot.flying && !pilot.grounded ? v3() : step, TOTAL_MASS);
  mover.applyImpulse(impulse, true);
  for (const side of hanging ? holds : []) {
    const body = pilot.grips[side]!.body;
    if (body.isDynamic()) body.applyImpulseAtPoint(scale(impulse, -1 / holds.length), handPoint(doll, side), true);
  }

  if (control === 1 && !pilot.climb && pilot.input.jump && !pilot.jumpHeld && pilot.grounded && time - pilot.lastJump > JUMP_COOLDOWN) {
    for (const body of doll.bodies) body.applyImpulse(v3(0, body.mass() * Math.max(0, JUMP_SPEED - body.linvel().y), 0), true);
    pilot.lastJump = time;
    pilot.grounded = false;
  }
  pilot.jumpHeld = pilot.input.jump;

  const poseKind = pilot.pose?.kind;
  if (poseKind !== "sit" && poseKind !== "dance" && poseKind !== "caught-carry" && poseKind !== "flag-captive") {
    swingLegs(doll, pilot, Math.hypot(v.x, v.z), dt, time, hanging);
  }
}

function swingLegs(doll: Ragdoll, pilot: Pilot, speed: number, dt: number, time: number, hanging: boolean) {
  const facing = qYaw(pilot.facing);
  const pelvis = doll.part("pelvis");
  let thighL = facing, thighR = facing, shinL = facing, shinR = facing;
  if (pilot.recovery.phase === "fallen") return;
  const airborne = hanging || (!pilot.grounded && (speed <= 1.2 || pilot.airTime > 0.12 || time - pilot.lastJump < 0.28));
  const crouching = !!pilot.input.crouch && !airborne;
  if (pilot.recovery.phase === "stumble" && !(pilot.input.sprint && speed > 1.2)) {
    const step = Math.sin(pilot.recovery.elapsed * 12) * 0.42;
    thighL = qMul(facing, qRoll(step));
    thighR = qMul(facing, qRoll(-step));
  } else if (airborne) {
    thighL = thighR = qMul(facing, qPitch(-0.35));
    shinL = shinR = qMul(thighL, qPitch(0.7));
  } else if (speed > 0.35) {
    pilot.gait += dt * (CADENCE + speed * CADENCE_PER_SPEED);
    const amp = Math.min(STEP_AMP_MAX, speed * STEP_AMP) * (crouching ? 0.55 : 1);
    const direction = pilot.input.mz < 0 ? -1 : 1;
    const s = Math.sin(pilot.gait) * direction;
    const baseHip = crouching ? -0.82 : 0;
    const baseKnee = crouching ? 1.42 : 0;
    thighL = qMul(facing, qPitch(baseHip - s * amp));
    thighR = qMul(facing, qPitch(baseHip + s * amp));
    shinL = qMul(thighL, qPitch(baseKnee + Math.max(0, Math.cos(pilot.gait)) * amp * 1.4));
    shinR = qMul(thighR, qPitch(baseKnee + Math.max(0, -Math.cos(pilot.gait)) * amp * 1.4));
  } else if (crouching) {
    thighL = thighR = qMul(facing, qPitch(-0.82));
    shinL = shinR = qMul(thighL, qPitch(1.42));
  }
  driveOrientation(doll.part("thighL"), thighL, LEG, dt, pelvis);
  driveOrientation(doll.part("thighR"), thighR, LEG, dt, pelvis);
  driveOrientation(doll.part("shinL"), shinL, LEG, dt, doll.part("thighL"));
  driveOrientation(doll.part("shinR"), shinR, LEG, dt, doll.part("thighR"));
}

const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));
