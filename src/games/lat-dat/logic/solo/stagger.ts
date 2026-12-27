import { releaseAll } from "../ragdoll/grab";
import { idleInput } from "../ragdoll/pilot";
import { hitCooldown, pushed } from "./health";
import type { Fighter, Round } from "./round";

export function stagger(r: Round, victim: Fighter, source: string, duration: number) {
  pushed(victim.health, source, r.seconds);
  victim.health.stunnedUntil = Math.max(victim.health.stunnedUntil, r.seconds + duration);
  victim.health.immuneUntil = r.seconds + hitCooldown;
  for (const hand of ["L", "R"] as const) if (victim.pilot.grips[hand]) victim.pilot.blocked[hand] = true;
  // Release only what the victim holds. Other players can still carry them.
  releaseAll(r.world, victim.pilot);
  victim.pilot.input = idleInput(victim.pilot.facing);
}
