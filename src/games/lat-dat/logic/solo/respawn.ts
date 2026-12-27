import { v3, type Vec } from "../math";
import { createRagdoll } from "../ragdoll/body";
import { createPilot } from "../ragdoll/pilot";
import { newHealth } from "./health";
import type { Fighter, Round } from "./round";

// Rebuild the whole doll on a clear spot, preserving identity, score and input sequence.
export function reviveAt(r: Round, f: Fighter, starts: Vec[], yaw: number) {
  let best = starts[0],
    room = -1;
  for (const start of starts) {
    let clearance = Infinity;
    for (const other of r.fighters)
      if (!other.out) {
        const p = other.doll.part("pelvis").translation();
        clearance = Math.min(clearance, Math.hypot(start[0] - p.x, start[2] - p.z));
      }
    if (clearance > room) {
      best = start;
      room = clearance;
    }
  }
  f.doll = createRagdoll(r.world, f.person.seat, v3(best[0], best[1] + 0.05, best[2]), yaw, { player: f.person.id });
  f.pilot = createPilot(yaw);
  f.health = newHealth(r.maxHp);
  f.health.immuneUntil = r.seconds + 1.5;
  f.yaw = yaw;
  f.out = null;
  f.fatal = undefined;
}
