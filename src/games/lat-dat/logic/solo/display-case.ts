import { RAPIER, worldGroups, type World, type RigidBody } from "../physics";
import type { V3 } from "../math";
import type { Weapon } from "./handling";
import type { Round } from "./round";

export const CASE_WIDTH = 1.46;
export const CASE_HEIGHT = 2.58;

// Keep each glass cover separate so that removing it never changes another stand or the floor.
export function glassCover(world: World, at: V3) {
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(at.x, at.y + CASE_HEIGHT / 2, at.z));
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(CASE_WIDTH / 2, CASE_HEIGHT / 2, CASE_WIDTH / 2).setCollisionGroups(worldGroups),
    body,
  );
  return body;
}

function strikesGlass(r: Round, w: Weapon, glass: RigidBody, velocity: V3) {
  let struck = false;
  for (let i = 0; i < w.body.numColliders() && !struck; i++) {
    r.world.contactPair(w.body.collider(i), glass.collider(0), (m, flipped) => {
      const n = m.normal();
      const speed = (n.x * velocity.x + n.y * velocity.y + n.z * velocity.z) * (flipped ? -1 : 1);
      if (speed < 3) return;
      for (let j = 0; j < m.numSolverContacts(); j++) {
        if (m.solverContactDist(j) <= 0.01) struck = true;
      }
    });
  }
  return struck;
}

// Inspect real contacts after stepping. Only an intentional throw can open a case.
export function breakCovers(r: Round, before: ReadonlyMap<number, { v: V3 }>) {
  for (const w of r.weapons) {
    if (w.owner || !w.source || w.thrownUntil <= r.seconds) continue;
    const motion = before.get(w.body.handle);
    if (!motion) continue;
    for (const slot of r.racks) {
      if (!slot.glass || !strikesGlass(r, w, slot.glass, motion.v)) continue;
      r.world.removeRigidBody(slot.glass);
      slot.glass = null;
      w.thrownUntil = 0;
      break;
    }
  }
}
