import type { Level } from "./cloud-isle";

/** Spots taken by single landmark decorations (x, z, radius), so scattered greenery leaves them clear. */
export const TOWER_SPOT = { x: 3.7, z: 3.4, r: 1.7 } as const;

/**
 * Scenery must stay out of the walking lane and away from signs, puzzle
 * pieces, the gate and checkpoint flags, so they never hide something the player needs.
 */
export function blocked(level: Level, x: number, z: number) {
  if (level.route) {
    // Keep the arrivals, departures and routes to the side islands unobstructed.
    const lawn=level.blocks.find(b=>b.tone==="grass"&&Math.abs(x-b.at[0])<b.size[0]/2&&Math.abs(z-b.at[2])<b.size[2]/2);
    if(!lawn||Math.abs(x-lawn.at[0])<lawn.size[0]*0.33||Math.abs(z-lawn.at[2])>lawn.size[2]*0.34)return true;
  }
  if (level.stations.length && z > 2 && z < 8 && x < -2) return true;
  if (Math.abs(x) < 2.5) return true;
  if (Math.abs(z - level.door.at[2]) < 1.2) return true;
  const near = (p: readonly number[], r: number) => Math.hypot(x - p[0], z - p[2]) < r;
  if (level.blocks.some(b => b.tone !== "grass" && near(b.at, 1.1))) return true;
  if (level.decks.some(d => d.kind === "lever" && near(d.at, 1.6))) return true;
  if (level.stations.some(s => near(s.near,1.7) || near(s.far,1.7))) return true;
  return level.signs.some((s) => near(s.at, 1.3)) || level.props.some((p) => near(p.at, 1.6)) ||
    near(level.plate.at, 1.8) || level.checkpoints.some((c) => near([c.spawn[0] + 2.2, 0, c.spawn[2] - 0.5], 1)) ||
    near([TOWER_SPOT.x, 0, TOWER_SPOT.z], TOWER_SPOT.r);
}
