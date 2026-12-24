import type { Level } from "../../../logic/levels/cloud-isle";

/** Spots taken by single landmark decorations (x, z, radius), so scattered greenery leaves them clear. */
export const TOWER_SPOT = { x: 3.7, z: 3.4, r: 1.7 } as const;

/**
 * Visual-only decorations must stay out of the walking lane and away from signs, puzzle
 * pieces, the gate and checkpoint flags, so they never hide something the player needs.
 */
export function blocked(level: Level, x: number, z: number) {
  if (Math.abs(x) < 2.5) return true;
  if (Math.abs(z - level.door.at[2]) < 1.2) return true;
  const near = (p: readonly number[], r: number) => Math.hypot(x - p[0], z - p[2]) < r;
  return level.signs.some((s) => near(s.at, 1.3)) || level.props.some((p) => near(p.at, 1.6)) ||
    near(level.plate.at, 1.8) || level.checkpoints.some((c) => near([c.spawn[0] + 2.2, 0, c.spawn[2] - 0.5], 1)) ||
    near([TOWER_SPOT.x, 0, TOWER_SPOT.z], TOWER_SPOT.r);
}
