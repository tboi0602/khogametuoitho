import { RAPIER, solidQueryGroups, type World } from "../physics";
import { balance } from "./balance";
import { climb } from "./climb";
import { dangle, handPoint, reach } from "./arms";
import { applyMuseumPose } from "./museum-pose";
import { add, forward, scale, v3 } from "../math";
import { releaseGrip, updateGrip, type GripEvent } from "./grab";
import { dampTwist } from "./twist";
import { stride } from "./stride";
import type { Ragdoll } from "./body";
import type { Pilot } from "./pilot";

/** Runs every muscle of one doll for a physics tick, before `world.step()`. */
export function steer(world: World, doll: Ragdoll, pilot: Pilot, dt: number, time: number): GripEvent[] {
  // Carried, actively seated, or flagpole-captive dolls are driven directly by their pose controller.
  // Running standing balance/stride concurrently would fight the seated posture and bounce off chairs.
  if (pilot.pose?.kind === "caught-carry" || pilot.pose?.kind === "sit" || pilot.pose?.kind === "flag-captive") {
    applyMuseumPose(doll, pilot, dt, time);
    dampTwist(doll, dt);
    return [];
  }
  const v = doll.part("pelvis").linvel();
  balance(world, doll, pilot, dt, time, Math.hypot(v.x, v.z));
  climb(world, doll, pilot, dt, time);
  if (!pilot.flying && !pilot.climb) finishMantle(world, doll, pilot);
  stride(doll, pilot, dt, time);
  if (pilot.pose) {
    applyMuseumPose(doll, pilot, dt, time);
    if (pilot.pose.kind === "uv-hold") {
      dangle(doll, pilot, "L", dt);
    }
  } else {
    reach(doll, pilot, "L", dt);
    reach(doll, pilot, "R", dt);
    dangle(doll, pilot, "L", dt);
    dangle(doll, pilot, "R", dt);
  }
  dampTwist(doll, dt);
  return [updateGrip(world, doll, pilot, "L"), updateGrip(world, doll, pilot, "R")];
}

// Once the hips clear a fixed ledge, hanging on would force the arms through
// the torso. Transfer weight onto the landing while the player pushes forward.
function finishMantle(world: World, doll: Ragdoll, pilot: Pilot) {
  if (pilot.input.mz <= 0 || pilot.input.pitch > -0.55) return;
  const hands = (["L", "R"] as const).filter(side => pilot.grips[side]);
  if (!hands.some(side => pilot.grips[side]?.aboveHip) || hands.some(side => !pilot.grips[side]!.body.isFixed())) return;
  // At the lip the hips can still be outside the wall, or already higher
  // than the standing spring's range. Probe the actual landing ahead.
  const dir = forward(pilot.input.yaw);
  const origin = add(doll.part("pelvis").translation(), scale(dir, 0.38));
  const hit = world.castRayAndGetNormal(new RAPIER.Ray(origin, v3(0, -1, 0)), 1.2, true, undefined, solidQueryGroups);
  if (!hit?.collider.parent()?.isFixed() || hit.normal.y < 0.8 || hit.timeOfImpact < 0.32) return;
  const top = origin.y - hit.timeOfImpact;
  if (hands.some(side => Math.abs(handPoint(doll, side).y - top) > 0.3)) return;
  for (const side of hands) {
    releaseGrip(world, pilot, side);
    pilot.blocked[side] = true;
  }
  const v = doll.part("pelvis").linvel();
  const step = scale(dir, Math.max(0, Math.min(2.8, 2.8 - v.x * dir.x - v.z * dir.z)));
  step.y = Math.max(0, Math.min(2.2, 2.2 - v.y));
  for (const body of doll.bodies) body.applyImpulse(scale(step, body.mass()), true);
}
