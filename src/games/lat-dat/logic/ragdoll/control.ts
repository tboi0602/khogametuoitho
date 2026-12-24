import type { World } from "../physics";
import { balance } from "./balance";
import { dangle, reach } from "./arms";
import { updateGrip, type GripEvent } from "./grab";
import { stride } from "./stride";
import type { Ragdoll } from "./body";
import type { Pilot } from "./pilot";

/** Runs every muscle of one doll for a physics tick, before `world.step()`. */
export function steer(world: World, doll: Ragdoll, pilot: Pilot, dt: number, time: number): GripEvent[] {
  const v = doll.part("pelvis").linvel();
  balance(world, doll, pilot, dt, time, Math.hypot(v.x, v.z));
  stride(doll, pilot, dt, time);
  reach(doll, pilot, "L", dt);
  reach(doll, pilot, "R", dt);
  dangle(doll, pilot, "L", dt);
  dangle(doll, pilot, "R", dt);
  return [updateGrip(world, doll, pilot, "L"), updateGrip(world, doll, pilot, "R")];
}
