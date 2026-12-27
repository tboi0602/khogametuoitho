import { trainSettings } from "./train-settings";
import { reviveAt } from "./respawn";
import { detach } from "../ragdoll/grab";
import { insideFurnace, inTender, onEngineCar, train } from "./maps/train";
import { buildCoalHeap, replenishCoal } from "./coal-stock";
import type { World } from "../physics";
import type { Round } from "./round";

export function newJourney(world: World, settings = trainSettings()) {
  return {
    settings,
    points: new Map<string, number>(),
    pile: buildCoalHeap(world),
    nextCoal: 0,
    shove: new Map<string, number>(),
    delivery: null as { id: string; time: number } | null,
  };
}

export function stepJourney(r: Round) {
  const race = r.train;
  if (!race || (r.phase !== "fight" && r.phase !== "done")) return;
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
      if (r.phase === "fight" && eligible && id) {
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
  if (r.phase === "fight" && r.seconds + 1e-6 >= race.settings.duration) {
    r.seconds = race.settings.duration;
    const top = Math.max(0, ...race.points.values());
    const leaders = r.fighters.filter(f => (race.points.get(f.person.id) ?? 0) === top);
    r.winner = leaders.length === 1 ? leaders[0].person.id : "";
    r.phase = "done";
    r.remaining = 8;
  }
  for (const f of r.fighters) {
    if (f.out && !f.person.away && (r.phase === "done" || r.seconds + 1e-6 >= (f.out.at ?? r.seconds) + race.settings.revive))
      reviveAt(r, f, train.starts, Math.PI);
  }
}
