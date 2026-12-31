import { RAPIER, npcQueryGroups, playerGroups, GRAVITY, type World } from "../physics";
import { qMul, qPitch, qRoll, qYaw, v3, wrapAngle } from "../math";
import { STAND_HEIGHT, TOTAL_MASS } from "./anatomy";
import { recover } from "./recovery";
import { driveOrientation } from "./drive";
import type { Ragdoll } from "./body";
import type { Pilot } from "./pilot";

const SPRING = 220;
const DAMPER = 24;
const JUMP_GRACE = 0.3;
/** Side-to-side hip roll at full walking pace (rad), which gives the heavy, waddling walk. */
export const SWAY = 0.26;
/** Forward lean per m/s of walking speed, capped at 4 m/s. */
export const LEAN = 0.07;
/** The head turns toward the camera, but never further than this from the body's facing. */
const NECK_TURN = 1.1;

/**
 * What the pelvis stands on (level, prop or another doll) and how far below it is, or null.
 * Something the doll holds in its own hands is never ground: standing on it would let the
 * doll lift itself (and whatever it carries) into the air.
 */
export function groundUnder(world: World, doll: Ragdoll, pilot: Pilot) {
  const p = doll.part("pelvis").translation();
  const probe = (STAND_HEIGHT + 0.4) * doll.scale;
  // All static walls and islands share one body. A wall grip must not exclude
  // the landing ledge (or the floor under the player) from support queries.
  const held = [pilot.grips.L, pilot.grips.R].map(g => g?.body.isDynamic() ? g.body.handle : undefined);
  const hit = world.castRay(new RAPIER.Ray(p, v3(0, -1, 0)), probe, true, undefined, doll.lightweight ? npcQueryGroups : playerGroups(doll.seat), undefined, undefined,
    (collider) => !held.includes(collider.parent()?.handle));
  return hit && hit.timeOfImpact > 0 ? { ice: hit.collider.friction() < 0.09, distance: hit.timeOfImpact, body: hit.collider.parent(), point: v3(p.x, p.y - hit.timeOfImpact, p.z) } : null;
}

/**
 * Keeps the doll upright: a spring holds the pelvis at standing height while there is ground under it,
 * and PD torques turn pelvis and chest to the facing direction. Gains drop in the air so the doll
 * tumbles and swings loosely when hanging or falling.
 */
export function balance(world: World, doll: Ragdoll, pilot: Pilot, dt: number, time: number, speed: number) {
  const s = doll.scale;
  const stand = STAND_HEIGHT * s;
  const pelvis = doll.part("pelvis");
  const ground = groundUnder(world, doll, pilot);
  pilot.grounded = ground !== null && ground.distance < stand + 0.18 * s;
  pilot.airTime = pilot.grounded ? 0 : pilot.airTime + dt;
  pilot.flying = !![pilot.grips.L,pilot.grips.R].some(g => (g?.body.userData as {wing?:string}|undefined)?.wing);
  pilot.floorVelocity = ground?.body?.isKinematic() ? ground.body.velocityAtPoint(ground.point) : undefined;
  pilot.ice = !!ground?.ice;
  const support = recover(doll, pilot, dt);
  const hanging = [pilot.grips.L, pilot.grips.R].some(grip => grip && !grip.carried);
  const crouching = !!pilot.input.crouch && pilot.grounded && !hanging;
  const walking = pilot.grounded && !hanging ? Math.min(1, speed / 2) * support : 0;
  const bounce = 0.048 * s * Math.cos(2 * pilot.gait) * walking * (crouching ? 0.35 : 1);
  const jumping = time - pilot.lastJump < JUMP_GRACE;
  const targetHeight = stand - (crouching ? 0.28 * s : 0);
  const seatedOrCarried =
    pilot.pose?.kind === "sit" ||
    pilot.pose?.kind === "caught-carry" ||
    pilot.pose?.kind === "flag-captive";
  if (ground && !jumping && !seatedOrCarried) {
    // Dampen the whole body. Vertical motion of the pelvis alone includes
    // the rocking stride and can feed energy into the spring during fast turns.
    let vy = 0;
    for (const body of doll.bodies) vy += body.mass() * body.linvel().y;
    vy = vy / TOTAL_MASS - (pilot.floorVelocity?.y ?? 0);
    const force = TOTAL_MASS * (SPRING * (targetHeight + bounce - (1 - support) * 0.47 * s - ground.distance) - DAMPER * vy - GRAVITY * 0.92);
    const clamped = Math.min(Math.max(force, 0), TOTAL_MASS * 40);
    pelvis.applyImpulse(v3(0, clamped * dt, 0), true);
    // The legs push off what they stand on: a crate or another doll is pressed down as hard.
    if (ground.body?.isDynamic()) ground.body.applyImpulseAtPoint(v3(0, -clamped * dt, 0), ground.point, true);
  }
  const strength = pilot.grounded ? support : hanging ? 0.25 : 0.45;
  const facing = qYaw(pilot.facing);
  // Hanging and looking down means hauling up: bend the torso forward over the hands.
  // Crouching leans slightly forward so hands easily touch items on the ground.
  const lean =
    pilot.climb ? (pilot.climb.phase === "mantle" ? 0.48 : 0.12)
    : hanging && !pilot.flying && pilot.input.pitch < 0
      ? -pilot.input.pitch * 0.7
      : Math.min(speed, 4) * LEAN + (crouching ? 0.34 : 0);
  // The hips rock over the stepping leg and the chest counters a little, in step with the legs.
  const sway = Math.sin(pilot.gait) * SWAY * walking;
  const torso = { stiffness: 380 * strength, damping: 36 * strength, maxTorque: 700 * strength };
  driveOrientation(pelvis, qMul(facing, qRoll(sway)), torso, dt);
  driveOrientation(doll.part("chest"), qMul(facing, qMul(qPitch(lean), qRoll(-0.19 * Math.sin(pilot.gait - 0.55) * walking + pilot.recovery.lean * walking))), torso, dt);
  if (!pilot.pose) {
    const turn = Math.max(-NECK_TURN, Math.min(NECK_TURN, wrapAngle(pilot.input.yaw - pilot.facing)));
    const look = qMul(qYaw(pilot.facing + turn), qMul(qPitch(-pilot.input.pitch * 0.45), qRoll(-0.13 * Math.sin(pilot.gait - 1) * walking)));
    driveOrientation(doll.part("head"), look, { stiffness: 260, damping: 26, maxTorque: 40 }, dt, doll.part("chest"));
  }
}
