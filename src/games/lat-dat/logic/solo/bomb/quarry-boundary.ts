import { RAPIER, solidQueryGroups, type World } from "../../physics";
import { scale, v3 } from "../../math";
import { releaseAll } from "../../ragdoll/grab";
import type { Fighter } from "../round";
import type { BombTagState } from "./state";

export function updateShrinkingWalls(world: World, b: BombTagState, alive: Fighter[], dt: number) {
  const moving = b.currentHalf > b.targetHalf;
  if (moving) {
    b.currentHalf = Math.max(b.targetHalf, b.currentHalf - dt * 2.2);
  }
  const offset = b.currentHalf + 1.0; // WALL_THICK / 2 = 1.0
  b.walls.north.setNextKinematicTranslation(v3(0, b.spec.wallH / 2, -offset));
  b.walls.south.setNextKinematicTranslation(v3(0, b.spec.wallH / 2, offset));
  b.walls.east.setNextKinematicTranslation(v3(offset, b.spec.wallH / 2, 0));
  b.walls.west.setNextKinematicTranslation(v3(-offset, b.spec.wallH / 2, 0));

  // Gently push any fighter caught near the shrinking wall inward so nobody ever clips out
  const limit = b.currentHalf - (moving ? 1.45 : 0.85);
  for (const f of alive) {
    const p = f.doll.part("pelvis").translation();
    let nx = 0;
    let nz = 0;
    if (p.x > limit) nx = -(p.x - limit);
    else if (p.x < -limit) nx = -(p.x + limit);
    if (p.z > limit) nz = -(p.z - limit);
    else if (p.z < -limit) nz = -(p.z + limit);
    if (nx !== 0 || nz !== 0) {
      // At a narrowing gap, lift the fighter over the ledge before the moving
      // wall can pin the doll. Leave open tunnels and normal movement alone.
      const inward = scale(v3(nx, 0, nz), 1 / Math.hypot(nx, nz));
      const solid = (dir: typeof inward, range: number) =>
        world.castRay(new RAPIER.Ray(p, dir), range, true, RAPIER.QueryFilterFlags.ONLY_FIXED, solidQueryGroups);
      const blocked =
        (moving || Math.max(Math.abs(p.x), Math.abs(p.z)) > b.currentHalf) &&
        solid(inward, 1.65) &&
        !solid(v3(0, 1, 0), 2.3);
      if (blocked && (f.pilot.grips.L || f.pilot.grips.R)) releaseAll(world, f.pilot);
      const lift = blocked ? Math.max(0, (7.8 - f.doll.part("pelvis").linvel().y) * 2.4) : 0.3;
      const nudge = v3(nx * 5.5, lift, nz * 5.5);
      for (const body of f.doll.bodies) body.applyImpulse(scale(nudge, body.mass() * dt * 12), true);
    }
  }
}
