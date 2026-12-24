import { RAPIER, type RigidBody, type World } from "../physics";
import { qIdentity, v3 } from "../math";
import { TOTAL_MASS } from "../ragdoll/anatomy";
import type { Level, Region, Vec } from "./cloud-isle";

/** Owner tag stored in a doll body's userData. */
export type DollTag = { player: string };

/**
 * Weight resting in the volume just above the plate. A doll counts its whole mass once,
 * however many of its limbs are on the pad; level geometry is ignored.
 */
export function plateLoad(world: World, level: Level) {
  const { at, size } = level.plate;
  const half = v3(size[0] / 2, 0.35, size[2] / 2);
  const centre = v3(at[0], at[1] + size[1] / 2 + half.y, at[2]);
  const seen = new Set<RigidBody | string>();
  let mass = 0;
  world.intersectionsWithShape(centre, qIdentity(), new RAPIER.Cuboid(half.x, half.y, half.z), (collider) => {
    const body = collider.parent();
    if (!body || !body.isDynamic()) return true;
    const tag = body.userData as Partial<DollTag> | undefined;
    const key = tag?.player ?? body;
    if (!seen.has(key)) {
      seen.add(key);
      mass += tag?.player ? TOTAL_MASS : body.mass();
    }
    return true;
  });
  return mass;
}

/** Moves the door toward open (1) or shut (0); returns the new openness. */
export function driveDoor(door: RigidBody, level: Level, openness: number, pressed: boolean, dt: number) {
  const travel = (level.door.speed * dt) / level.door.drop;
  const next = Math.min(1, Math.max(0, openness + (pressed ? travel : -travel)));
  const [x, y, z] = level.door.at;
  door.setNextKinematicTranslation(v3(x, y - next * level.door.drop, z));
  return next;
}

export function inside(region: Region, p: { x: number; y: number; z: number }) {
  return p.x >= region.min[0] && p.x <= region.max[0] && p.y >= region.min[1] && p.y <= region.max[1] && p.z >= region.min[2] && p.z <= region.max[2];
}

export const vec = (p: Vec) => v3(p[0], p[1], p[2]);
