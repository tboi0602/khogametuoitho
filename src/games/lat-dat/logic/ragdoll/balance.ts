import { RAPIER, playerGroups, GRAVITY, type World } from "../physics";
import { qMul, qPitch, qRoll, qYaw, v3, wrapAngle } from "../math";
import { STAND_HEIGHT, TOTAL_MASS } from "./anatomy";
import { driveOrientation } from "./drive";
import type { Ragdoll } from "./body";
import type { Pilot } from "./pilot";

const PROBE = STAND_HEIGHT + 0.4;
const SPRING = 220;
const DAMPER = 24;
const JUMP_GRACE = 0.3;
/** Side-to-side hip roll at full walking pace (rad), which gives the heavy, waddling walk. */
const SWAY = 0.11;
/** Forward lean per m/s of walking speed, capped at 4 m/s. */
const LEAN = 0.07;
/** The head turns toward the camera, but never further than this from the body's facing. */
const NECK_TURN = 1.1;

/**
 * What the pelvis stands on (level, prop or another doll) and how far below it is, or null.
 * Something the doll holds in its own hands is never ground: standing on it would let the
 * doll lift itself (and whatever it carries) into the air.
 */
export function groundUnder(world: World, doll: Ragdoll, pilot: Pilot) {
  const p = doll.part("pelvis").translation();
  const held = [pilot.grips.L?.body.handle, pilot.grips.R?.body.handle];
  const hit = world.castRay(new RAPIER.Ray(p, v3(0, -1, 0)), PROBE, true, undefined, playerGroups(doll.seat), undefined, undefined,
    (collider) => !held.includes(collider.parent()?.handle));
  return hit ? { distance: hit.timeOfImpact, body: hit.collider.parent(), point: v3(p.x, p.y - hit.timeOfImpact, p.z) } : null;
}

/**
 * Keeps the doll upright: a spring holds the pelvis at standing height while there is ground under it,
 * and PD torques turn pelvis and chest to the facing direction. Gains drop in the air so the doll
 * tumbles and swings loosely when hanging or falling.
 */
export function balance(world: World, doll: Ragdoll, pilot: Pilot, dt: number, time: number, speed: number) {
  const pelvis = doll.part("pelvis");
  const ground = groundUnder(world, doll, pilot);
  pilot.grounded = ground !== null && ground.distance < STAND_HEIGHT + 0.18;
  const jumping = time - pilot.lastJump < JUMP_GRACE;
  if (ground && !jumping) {
    const vy = pelvis.linvel().y;
    const force = TOTAL_MASS * (SPRING * (STAND_HEIGHT - ground.distance) - DAMPER * vy - GRAVITY * 0.92);
    const clamped = Math.min(Math.max(force, 0), TOTAL_MASS * 40);
    pelvis.applyImpulse(v3(0, clamped * dt, 0), true);
    // The legs push off what they stand on: a crate or another doll is pressed down as hard.
    if (ground.body?.isDynamic()) ground.body.applyImpulseAtPoint(v3(0, -clamped * dt, 0), ground.point, true);
  }
  const hanging = pilot.grips.L !== null || pilot.grips.R !== null;
  const strength = pilot.grounded ? 1 : hanging ? 0.25 : 0.45;
  const facing = qYaw(pilot.facing);
  // Hanging and looking down means hauling up: bend the torso forward over the hands.
  const lean = hanging && pilot.input.pitch < 0 ? -pilot.input.pitch * 0.7 : Math.min(speed, 4) * LEAN;
  // The hips rock over the stepping leg and the chest counters a little, in step with the legs.
  const walking = pilot.grounded && !hanging ? Math.min(1, speed / 2) : 0;
  const sway = Math.sin(pilot.gait) * SWAY * walking;
  const torso = { stiffness: 380 * strength, damping: 36 * strength, maxTorque: 700 * strength };
  driveOrientation(pelvis, qMul(facing, qRoll(sway)), torso, dt);
  driveOrientation(doll.part("chest"), qMul(facing, qMul(qPitch(lean), qRoll(-sway * 0.5))), torso, dt);
  const turn = Math.max(-NECK_TURN, Math.min(NECK_TURN, wrapAngle(pilot.input.yaw - pilot.facing)));
  const look = qMul(qYaw(pilot.facing + turn), qPitch(-pilot.input.pitch * 0.45));
  driveOrientation(doll.part("head"), look, { stiffness: 260, damping: 26, maxTorque: 40 }, dt, doll.part("chest"));
}
