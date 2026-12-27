import { add, forward, scale, v3, type V3 } from "../math";
import { GRAVITY, RAPIER, solidQueryGroups, type World } from "../physics";
import { handPoint } from "./arms";
import { TOTAL_MASS } from "./anatomy";
import { releaseGrip } from "./grab";
import type { Ragdoll } from "./body";
import type { Pilot } from "./pilot";

const sides = ["L", "R"] as const;
const WIND_UP = 0.1;
const RELEASE_WINDOW = 0.3;

export type Climb = {
  phase: "pull" | "reach" | "mantle";
  start: number;
  dir: V3;
  wall: number;
  height: number;
  both: boolean;
  released?: boolean;
};

// Query from the gripping hand. Floors, loose objects and other dolls cannot
// serve as a launch point, even when a wall happens to be behind them.
function wallHold(world: World, doll: Ragdoll, pilot: Pilot, time: number): Climb | undefined {
  const face = forward(pilot.input.yaw);
  const hands = sides.filter(side => pilot.grips[side]);
  if (!hands.length || hands.some(side => !pilot.grips[side]!.body.isFixed())) return;
  for (const side of hands) {
    const grip = pilot.grips[side]!;
    if (!grip.aboveHip || grip.carried) continue;
    const hand = handPoint(doll, side);
    const from = add(hand, scale(face, -0.25));
    from.y -= 0.12;
    const ray = new RAPIER.Ray(from, face);
    const wall = world.castRayAndGetNormal(ray, 0.5, true, undefined, solidQueryGroups);
    if (!wall || !wall.timeOfImpact || wall.collider.parent()?.handle !== grip.body.handle || Math.abs(wall.normal.y) > 0.35) continue;
    const dir = v3(-wall.normal.x, 0, -wall.normal.z);
    const touch = ray.pointAt(wall.timeOfImpact);
    const both = hands.length === 2;
    const base = { dir, both, start: time, wall: dir.x * touch.x + dir.z * touch.z };
    if (pilot.input.mz > 0) {
      // Look just inside the face so even the thin bamboo fence has a lip.
      const above = add(touch, scale(dir, 0.06));
      above.y = hand.y + (both ? 0.68 : 0.43);
      const top = world.castRayAndGetNormal(new RAPIER.Ray(above, v3(0, -1, 0)), 1, true, undefined, solidQueryGroups);
      if (top?.collider.parent()?.isFixed() && top.normal.y > 0.8 && top.timeOfImpact > 0) {
        return { ...base, phase: "mantle", height: above.y - top.timeOfImpact };
      }
    }
    return { ...base, phase: "pull", height: hand.y };
  }
}

// Share the push between body parts to preserve joint velocities and avoid
// a sharp tug on the wrists. The solver still handles the wall and ceiling.
function pushOff(doll: Ragdoll, dir: V3, up: number, ahead: number) {
  const v = v3();
  for (const b of doll.bodies) {
    const velocity = b.linvel();
    const fraction = b.mass() / TOTAL_MASS;
    v.x += velocity.x * fraction;
    v.y += velocity.y * fraction;
    v.z += velocity.z * fraction;
  }
  const change = scale(dir, ahead - v.x * dir.x - v.z * dir.z);
  change.y = Math.min(5.6, Math.max(0, up - v.y));
  for (const b of doll.bodies) b.applyImpulse(scale(change, b.mass()), true);
}

export function climb(world: World, doll: Ragdoll, pilot: Pilot, dt: number, time: number) {
  const input = pilot.input;
  if (pilot.pose || pilot.flying || pilot.recovery.phase === "fallen") {
    pilot.climb = undefined;
    return;
  }
  if (input.jump && !pilot.jumpHeld && !pilot.climb) {
    pilot.climb = wallHold(world, doll, pilot, time);
    if (pilot.climb) {
      pilot.jumpHeld = true;
      pilot.lastJump = time;
    }
  }
  const c = pilot.climb;
  if (!c) return;
  // Inclusive bounds even when the physics clock lands a fraction of a tick off.
  const age = Math.round((time - c.start) * 1000) / 1000;
  const grips = pilot.grips;
  if (sides.some(side => grips[side] && !grips[side].body.isFixed())) {
    pilot.climb = undefined;
    return;
  }
  if (c.phase === "reach") {
    if (age >= 0.46 || (grips.L && grips.R) || (!c.both && (grips.L || grips.R))) pilot.climb = undefined;
    return;
  }
  if (!grips.L && !grips.R) {
    pilot.climb = undefined;
    return;
  }
  const pelvis = doll.part("pelvis");
  const p = pelvis.translation();
  const rise = c.height - p.y;
  const held = (grips.L && input.left) || (grips.R && input.right);
  if (!held || c.released) {
    if (c.phase === "pull" && age >= WIND_UP && age <= WIND_UP + RELEASE_WINDOW) {
      // Release even when the next press arrived before this physics step.
      if (held) for (const side of sides) releaseGrip(world, pilot, side);
      c.phase = "reach";
      c.start = time;
      c.height += c.both ? 0.55 : 0.34;
      const gap = c.wall - p.x * c.dir.x - p.z * c.dir.z;
      const ahead = Math.min(2.5, Math.max(-0.6, (gap - 0.63) * 4));
      const lift = Math.min(1, Math.max(0, rise - 0.55));
      pushOff(doll, c.dir, (c.both ? 2.5 : 1.95) + lift, ahead);
    } else pilot.climb = undefined;
    return;
  }
  if (c.phase === "mantle" && (rise < 0.45 || (age >= 0.29 && rise < 0.61))) {
    for (const side of sides) {
      if (!grips[side]) continue;
      releaseGrip(world, pilot, side);
      pilot.blocked[side] = true;
    }
    // Leave enough clearance for the knees to pass the lip before landing.
    const up = Math.sqrt(-2 * GRAVITY * (Math.max(0, rise) + (c.both ? 0.97 : 0.87)));
    pushOff(doll, c.dir, up, 2.5);
    pilot.climb = undefined;
    return;
  }
  if (age > (c.phase === "mantle" ? 0.85 : WIND_UP + RELEASE_WINDOW)) {
    pilot.climb = undefined;
    return;
  }
  const speed = Math.min(c.both ? 3.4 : 2.5, (rise - (c.phase === "mantle" ? 0 : 0.34)) * 7);
  const lift = Math.min(32, Math.max(0, 10 + (speed - pelvis.linvel().y) * 14));
  const chest = doll.part("chest");
  for (const part of [pelvis, chest]) part.applyImpulse(v3(0, lift * part.mass() * dt, 0), true);
}
