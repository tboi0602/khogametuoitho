import { RAPIER, worldGroups, type World } from "../../physics";
import { idleInput } from "../../ragdoll/pilot";
import { COOP, DOOR_WIDTH, DOOR_Z, DROP_TIME, EAVES, HALF_DEPTH, HALF_WIDTH, coopPlaces, doorX } from "../maps/orchard-coop";
import { reviveAt } from "../respawn";
import type { Fighter, Round } from "../round";

export function createCoop(world: World) {
  const doors = [-1, 1].map((side) => {
    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(doorX(side, 0), EAVES / 2, DOOR_Z),
    );
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(DOOR_WIDTH / 2, EAVES / 2, 0.08).setCollisionGroups(worldGroups).setFriction(0.1),
      body,
    );
    return { side, body };
  });
  return {
    doors,
    progress: 0,
    open: 0,
    holdUntil: 0,
    pending: new Set<string>(),
    leaving: new Map<string, number>(),
  };
}

type Coop = ReturnType<typeof createCoop>;

// Keep each spot stable even if earlier arrivals get out first.
function vacantCell(r: Round) {
  const occupied = new Set(r.fighters.map((f) => f.out?.cell));
  const free = coopPlaces.findIndex(([x, , z], i) =>
    !occupied.has(i) && r.fighters.every((other) => {
      if (other.out) return true;
      const p = other.doll.part("pelvis").translation();
      return Math.hypot(p.x - x, p.z - z) > 0.94;
    }),
  );
  return free >= 0 ? free : coopPlaces.findIndex((_, i) => !occupied.has(i));
}

export function releasePrisoner(r: Round, coop: Coop, f: Fighter) {
  if (f.out?.cause !== "caught" || f.person.away) return;
  const slot = f.out.cell ??= vacantCell(r);
  coop.holdUntil = Math.max(coop.holdUntil, r.seconds + 2.4);
  if (r.seconds - (f.out.at ?? 0) < DROP_TIME) {
    coop.pending.add(f.person.id);
    return;
  }
  coop.pending.delete(f.person.id);
  // Resume simulation at the feet of the visible prisoner, facing the entrance.
  reviveAt(r, f, [coopPlaces[slot]], 0);
  coop.leaving.set(f.person.id, r.seconds);
  f.health.immuneUntil = r.seconds + 3.4;
}

export function updatePrisoner(r: Round, coop: Coop, f: Fighter, jail: number) {
  if (f.out?.cause !== "caught") return;
  f.out.cell ??= vacantCell(r);
  if (coop.pending.has(f.person.id) || (jail && r.seconds + 1e-6 >= (f.out.at ?? 0) + jail))
    releasePrisoner(r, coop, f);
}

export function moveCoopDoors(r: Round, coop: Coop, dt: number) {
  const occupied = coop.progress > 0 && r.fighters.some((f) => {
    if (f.out) return false;
    const p = f.doll.part("pelvis").translation();
    return p.y < EAVES && Math.abs(p.x - COOP.x) < HALF_WIDTH + 0.4 &&
      p.z > COOP.z - HALF_DEPTH && p.z < DOOR_Z + 0.85;
  });
  const opening = r.seconds < coop.holdUntil || occupied;
  const progress = Math.max(0, Math.min(1, coop.progress + dt * (opening ? 1 / 0.56 : -1 / 0.72)));
  if (coop.progress === progress) return;
  coop.progress = progress;
  coop.open = progress * progress * (3 - 2 * progress);
  for (const { side, body } of coop.doors)
    body.setNextKinematicTranslation({ x: doorX(side, coop.open), y: EAVES / 2, z: DOOR_Z });
}

// Use ordinary walking physics through the open door, then give control back.
export function walkOut(r: Round, coop: Coop, f: Fighter) {
  const start = coop.leaving.get(f.person.id);
  if (start === undefined) return;
  const p = f.doll.part("pelvis").translation();
  if (p.z > DOOR_Z + 0.74 || r.seconds - start >= 2.65) {
    coop.leaving.delete(f.person.id);
    f.pilot.input = idleInput(0);
    return;
  }
  f.pilot.input = { ...idleInput(0), mz: coop.open >= 0.94 ? 1 : 0 };
}
