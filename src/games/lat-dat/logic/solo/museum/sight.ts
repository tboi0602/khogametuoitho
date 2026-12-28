import { RAPIER, solidQueryGroups, type World } from "../../physics";
import type { Point3 } from "../maps/museum";

/** Only solid scenery blocks sight or a handoff. Visitors can walk through the ray. */
export function clearPath(world: World, from: Point3, to: Point3) {
  const delta = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
  return !world.castRay(new RAPIER.Ray(from, delta), 0.99, true, undefined, solidQueryGroups);
}
