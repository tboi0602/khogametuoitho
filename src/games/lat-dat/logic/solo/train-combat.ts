import { forward, scale, sub, v3, type V3 } from "../math";
import { detach, releaseAll } from "../ragdoll/grab";
import { idleInput } from "../ragdoll/pilot";
import { hitCooldown, pushed } from "./health";
import type { Weapon } from "./handling";
import type { Fighter, Round } from "./round";

export const STUN = { coal: 2, shovel: 3.5 };

export function heldPassenger(r: Round, f: Fighter) {
  for (const grip of [f.pilot.grips.L, f.pilot.grips.R]) {
    if (!grip || grip.carried) continue;
    const passenger = r.fighters.find(other =>
      other !== f && !other.out && other.doll.bodies.includes(grip.body));
    if (passenger) return passenger;
  }
}

export function stagger(r: Round, victim: Fighter, source: string, duration: number) {
  pushed(victim.health, source, r.seconds);
  victim.health.stunnedUntil = Math.max(victim.health.stunnedUntil, r.seconds + duration);
  victim.health.immuneUntil = r.seconds + hitCooldown;
  for (const hand of ["L", "R"] as const) if (victim.pilot.grips[hand]) victim.pilot.blocked[hand] = true;
  // Release only what the victim holds. Other players can still carry them.
  releaseAll(r.world, victim.pilot);
  victim.pilot.input = idleInput(victim.pilot.facing);
}

export function trainStrike(r: Round, victim: Fighter, w: Weapon, point: V3) {
  if (!r.train || !w.source || r.seconds < victim.health.immuneUntil) return;
  if (w.kind !== "coal" && w.kind !== "shovel") return;
  if (w.owner ? w.kind !== "shovel" : !w.launched) return;
  stagger(r, victim, w.source, STUN[w.kind]);
  // One projectile can only stun on its first impact. Its delivery credit is separate.
  w.launched = false;
  r.hits.push({ key: ++r.hitId, time: r.seconds, target: victim.person.id, point,
    amount: 0, kick: w.kind === "shovel" ? 6 : 3 });
}

// A grabbed passenger takes precedence over a tool in the other hand.
export function shove(r: Round, f: Fighter, canPush?: (other:Fighter)=>boolean) {
  const race = r.train ?? r.orchard;
  if (!race || (r.phase !== "fight" && r.phase !== "done") || (race.shove.get(f.person.id) ?? 0) > r.seconds) return;
  const axis = forward(f.pilot.input.yaw);
  const origin = f.doll.part("chest").translation();
  const passenger = heldPassenger(r, f);
  if (passenger && canPush && !canPush(passenger)) return;
  let victim = passenger;
  let nearest = 1.94;
  if (!passenger) for (const other of r.fighters) {
    if (other === f || other.out || (canPush && !canPush(other))) continue;
    const d = sub(other.doll.part("chest").translation(), origin);
    const distance = Math.hypot(d.x, d.y, d.z);
    if (distance < nearest && axis.x * d.x + axis.z * d.z > distance * 0.45) {
      nearest = distance;
      victim = other;
    }
  }
  if (!victim || (!passenger && r.seconds < victim.health.immuneUntil)) return;
  race.shove.set(f.person.id, r.seconds + 1.15);
  detach(r.world, r.fighters.map(p => p.pilot), victim.doll.bodies);
  stagger(r, victim, f.person.id, passenger ? 0.85 : 0.32);
  const speed = passenger ? 12 : 6.4;
  const dv = v3(axis.x * speed, passenger ? 4.8 : 3, axis.z * speed);
  for (const body of victim.doll.bodies) body.applyImpulse(scale(dv, body.mass()), true);
  r.hits.push({ key: ++r.hitId, time: r.seconds, target: victim.person.id,
    point: victim.doll.part("chest").translation(), amount: 0, kick: speed });
  return victim;
}
