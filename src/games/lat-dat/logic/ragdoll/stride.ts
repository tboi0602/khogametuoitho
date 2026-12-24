import { add, forward, length, qMul, qPitch, qYaw, right, scale, v3, wrapAngle, type V3 } from "../math";
import { TOTAL_MASS, type Side } from "./anatomy";
import { handPoint } from "./arms";
import { driveOrientation } from "./drive";
import type { Ragdoll } from "./body";
import type { Pilot } from "./pilot";

// Heavy, slightly sluggish walking: moderate top speed, gentle acceleration and a soft stop.
const WALK_SPEED = 2.8;
const GROUND_ACCEL = 9;
/** How hard the ground grip corrects the velocity error each second (lower = more slide). */
const GRIP = 6;
/** Turning rate toward the move direction (1/s). */
const TURN_RATE = 6;
/** Steps per second at rest and the extra per m/s of speed. */
const CADENCE = 3.2, CADENCE_PER_SPEED = 1.5;
/** Leg swing per m/s of speed and its cap (rad). */
const STEP_AMP = 0.3, STEP_AMP_MAX = 0.75;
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
  const reaching = pilot.input.left || pilot.input.right;
  const moving = length(move) > 0.1;
  if (reaching || moving) {
    const target = reaching ? pilot.input.yaw : Math.atan2(move.x, move.z);
    pilot.facing = wrapAngle(pilot.facing + wrapAngle(target - pilot.facing) * Math.min(1, TURN_RATE * dt));
  }

  const v = pelvis.linvel();
  const want = scale(move, WALK_SPEED);
  const accel = pilot.grounded ? GROUND_ACCEL : AIR_ACCEL;
  const dv = v3(want.x - v.x, 0, want.z - v.z);
  // On the ground we also brake; in the air we only add, so swings keep their momentum.
  const push = pilot.grounded ? dv : moving ? scale(move, AIR_ACCEL) : v3();
  const limit = accel * dt;
  const step = pilot.grounded ? v3(clamp(push.x * GRIP * dt, limit), 0, clamp(push.z * GRIP * dt, limit)) : scale(push, dt);
  // Hanging (holding on, feet off the ground), walking input pushes the chest so the torso can
  // tip over a ledge (mantle). The hands push the hold the other way: a ledge doesn't move, but
  // a crate carried through the air takes it all back, so holding something is never a way to
  // fly. With the feet down, a doll holding a crate just walks and drags it along.
  const holds = (["L", "R"] as Side[]).filter((side) => pilot.grips[side] !== null);
  const hanging = holds.length > 0 && !pilot.grounded;
  const mover = hanging ? doll.part("chest") : pelvis;
  const impulse = scale(hanging ? scale(move, CLIMB_ACCEL * dt) : step, TOTAL_MASS);
  mover.applyImpulse(impulse, true);
  for (const side of hanging ? holds : []) {
    const body = pilot.grips[side]!.body;
    if (body.isDynamic()) body.applyImpulseAtPoint(scale(impulse, -1 / holds.length), handPoint(doll, side), true);
  }

  if (pilot.input.jump && !pilot.jumpHeld && pilot.grounded && time - pilot.lastJump > JUMP_COOLDOWN) {
    for (const body of doll.bodies) body.applyImpulse(v3(0, body.mass() * Math.max(0, JUMP_SPEED - body.linvel().y), 0), true);
    pilot.lastJump = time;
    pilot.grounded = false;
  }
  pilot.jumpHeld = pilot.input.jump;

  swingLegs(doll, pilot, Math.hypot(v.x, v.z), dt);
}

function swingLegs(doll: Ragdoll, pilot: Pilot, speed: number, dt: number) {
  const facing = qYaw(pilot.facing);
  const pelvis = doll.part("pelvis");
  let thighL = facing, thighR = facing, shinL = facing, shinR = facing;
  if (!pilot.grounded) {
    thighL = thighR = qMul(facing, qPitch(-0.35));
    shinL = shinR = qMul(thighL, qPitch(0.7));
  } else if (speed > 0.35) {
    pilot.gait += dt * (CADENCE + speed * CADENCE_PER_SPEED);
    const amp = Math.min(STEP_AMP_MAX, speed * STEP_AMP);
    const s = Math.sin(pilot.gait);
    thighL = qMul(facing, qPitch(-s * amp));
    thighR = qMul(facing, qPitch(s * amp));
    shinL = qMul(thighL, qPitch(Math.max(0, Math.cos(pilot.gait)) * amp * 1.4));
    shinR = qMul(thighR, qPitch(Math.max(0, -Math.cos(pilot.gait)) * amp * 1.4));
  }
  driveOrientation(doll.part("thighL"), thighL, LEG, dt, pelvis);
  driveOrientation(doll.part("thighR"), thighR, LEG, dt, pelvis);
  driveOrientation(doll.part("shinL"), shinL, LEG, dt, doll.part("thighL"));
  driveOrientation(doll.part("shinR"), shinR, LEG, dt, doll.part("thighR"));
}

const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));
