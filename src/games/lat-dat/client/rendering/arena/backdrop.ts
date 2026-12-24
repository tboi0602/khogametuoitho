import * as T from "three";
import { kitMaterial, merged, placed, transform, type Kit, type KitPiece } from "../assets/kit";

/**
 * Far scenery 80–250 m around the path: big floating mesas, some crowned with towers, walls
 * and houses. The fog fades them into soft silhouettes, so they give the islands depth without
 * detail. One merged mesh, no shadows.
 */

type Building = [KitPiece, number, number, number, number?];
type Mesa = { piece: KitPiece; at: [number, number, number]; yaw: number; scale: number; on: Building[] };

/** Mesa lawns stand 0.6 m above their origin (see far_cliffs in kit.py). */
const LAWN = 0.6;

const MESAS: Mesa[] = [
  // Ahead, where the path leads: the biggest ruin.
  { piece: "far_cliff_0", at: [18, -8, 235], yaw: 1.2, scale: 1.3, on: [["far_keep", 0, 0, 0.2], ["far_round_tower", 15, -9, 0], ["far_wall", -6, 13, 0.2], ["far_tower", -16, -6, 0.1]] },
  // Left and right of the climb.
  { piece: "far_cliff_1", at: [-125, -4, 85], yaw: 0.4, scale: 1, on: [["far_tower", 4, 2, 0.3], ["far_house", -12, 8, 0.9], ["far_house", -8, -9, 2.1]] },
  { piece: "far_cliff_0", at: [135, 2, 140], yaw: -0.6, scale: 1, on: [["far_round_tower", -6, 4, 0], ["far_wall", 6, -6, 1.1], ["far_house", 12, 10, 0.4]] },
  { piece: "far_cliff_1", at: [150, -16, 10], yaw: 2.2, scale: 0.8, on: [["far_round_tower", 0, 0, 0]] },
  // Behind the start.
  { piece: "far_cliff_0", at: [-90, -14, -75], yaw: 2.6, scale: 0.9, on: [["far_house", 0, 0, 0.5], ["far_tower", 10, -8, 0]] },
  // Bare rock far out, for layers of haze.
  { piece: "far_cliff_1", at: [-180, -22, 190], yaw: 0.9, scale: 1.2, on: [] },
  { piece: "far_cliff_0", at: [95, -26, -95], yaw: 1.7, scale: 0.9, on: [] },
  { piece: "far_cliff_1", at: [-60, -30, 300], yaw: 0.2, scale: 1.4, on: [] },
];

export function buildBackdrop(kit: Kit) {
  const parts: T.BufferGeometry[] = [];
  for (const mesa of MESAS) {
    const [x, y, z] = mesa.at;
    const base = transform(x, y, z, mesa.yaw, mesa.scale);
    parts.push(placed(kit, mesa.piece, base));
    for (const [name, bx, bz, yaw = 0] of mesa.on) {
      parts.push(placed(kit, name, base.clone().multiply(transform(bx, LAWN, bz, yaw))));
    }
  }
  const geometry = merged(parts);
  const material = kitMaterial();
  const group = new T.Group().add(new T.Mesh(geometry, material));
  return { group, dispose: () => { geometry.dispose(); material.dispose(); } };
}
