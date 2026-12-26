import { v3 } from "../math";
import { createRagdoll } from "../ragdoll/body";
import { createPilot } from "../ragdoll/pilot";
import { detach } from "../ragdoll/grab";
import { newHealth } from "./health";
import { insideFurnace, inTender, JOURNEY, onEngineCar, REVIVE, train } from "./maps/train";
import { buildCoalHeap, replenishCoal } from "./coal-stock";
import type { World } from "../physics";
import type { Fighter, Round } from "./round";

export function newJourney(world: World) {
  return {
    points: new Map<string, number>(),
    pile: buildCoalHeap(world),
    nextCoal: 0,
    shove: new Map<string, number>(),
    delivery: null as { id: string; time: number } | null,
  };
}

function respawn(r: Round, f: Fighter) {
  // Use the roomiest starting position. Recompute for each player revived
  // this tick, including anyone just returned to the train.
  let best = train.starts[0], room = -1;
  for (const start of train.starts) {
    let clearance = Infinity;
    for (const other of r.fighters) if (!other.out) {
      const p = other.doll.part("pelvis").translation();
      clearance = Math.min(clearance, Math.hypot(start[0] - p.x, start[2] - p.z));
    }
    if (clearance > room) { best = start; room = clearance; }
  }
  f.doll = createRagdoll(r.world, f.person.seat, v3(best[0], 0.05, best[2]), Math.PI, { player: f.person.id });
  f.pilot = createPilot(Math.PI);
  f.health = newHealth(r.maxHp);
  f.health.immuneUntil = r.seconds + 1.5;
  f.yaw = Math.PI;
  f.out = null;
  f.fatal = undefined;
}

export function stepJourney(r: Round) {
  const race = r.train;
  if (!race || r.phase !== "fight") return;
  let loose = 0;
  for (let i = r.weapons.length - 1; i >= 0; i--) {
    const w = r.weapons[i];
    if (w.kind !== "coal") continue;
    const p = w.body.translation();
    if (insideFurnace(p, 0.08)) {
      // Freeze eligibility at release. Walking onto the engine after a
      // long shot cannot make it score, nor can leaving undo a valid throw.
      const carrier = w.owner && r.fighters.find(f => f.person.id === w.owner && !f.out);
      const eligible = carrier ? onEngineCar(carrier.doll.part("pelvis").translation(), carrier.pilot.grounded)
        : !w.owner && w.fromEngine && r.seconds <= w.thrownUntil;
      const id = w.owner || w.source;
      if (eligible && id) {
        race.points.set(id, (race.points.get(id) ?? 0) + 1);
        race.delivery = { id, time: r.seconds };
      }
    } else if (!w.owner && inTender(p)) {
      loose++;
      continue;
    } else if (w.owner || r.seconds < w.thrownUntil + 9) {
      continue;
    }
    // A delivery consumes exactly one lump, including a two-handed carry.
    detach(r.world, r.fighters.map(f => f.pilot), [w.body]);
    r.world.removeRigidBody(w.body);
    r.weapons.splice(i, 1);
  }
  replenishCoal(r, loose);
  for (let i = 0; i < r.racks.length; i++) {
    const slot = r.racks[i];
    if (!slot.kind && !r.weapons.some(w => w.supply === i)) slot.kind = "shovel";
  }
  if (r.seconds + 1e-6 >= JOURNEY) {
    r.seconds = JOURNEY;
    const top = Math.max(0, ...race.points.values());
    const leaders = r.fighters.filter(f => (race.points.get(f.person.id) ?? 0) === top);
    r.winner = leaders.length === 1 ? leaders[0].person.id : "";
    r.phase = "done";
    r.remaining = 8;
    return;
  }
  for (const f of r.fighters) {
    if (f.out && !f.person.away && r.seconds + 1e-6 >= (f.out.at ?? r.seconds) + REVIVE) respawn(r, f);
  }
}
