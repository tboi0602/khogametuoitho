import { piece } from "./arena";
import type { Vec } from "../../math";

// The opening faces +Z. Coordinates and travel are shared by the gate meshes and colliders.
export const COOP = { x: -15, z: -4 };
export const HALF_WIDTH = 2.15, HALF_DEPTH = 1.8, EAVES = 3.12;
export const DOOR_WIDTH = 1.88;
export const DOOR_Z = COOP.z + HALF_DEPTH + 0.14;
export const DROP_TIME = 0.6;
export const doorX = (side: number, open: number) => COOP.x + side * DOOR_WIDTH * (0.5 + open);

// Front row first. Even a ten-player round with a single guard has a spot for every thief.
export const coopPlaces: Vec[] = [1, 0, -1].flatMap((row) =>
  [0, -1, 1].map((col): Vec => [COOP.x + col * 1.17, 0, COOP.z + row * 1.02]),
);

export function coopPieces() {
  const { x, z } = COOP;
  return [
    piece("cargo", [x, EAVES / 2, z - HALF_DEPTH], [2 * HALF_WIDTH, EAVES, 0.16]),
    piece("plaza", [x, EAVES + 0.08, z], [2 * HALF_WIDTH, 0.16, 2 * HALF_DEPTH]),
    ...[-1, 1].flatMap((side) => [
      piece("cargo", [x + side * HALF_WIDTH, EAVES / 2, z], [0.16, EAVES, 2 * HALF_DEPTH]),
      piece("cargo", [x + side * (DOOR_WIDTH + 0.13), EAVES / 2, z + HALF_DEPTH], [0.32, EAVES, 0.17]),
      piece("cargo", [x + side * 3, 0.63, z + 1], [1.62, 1.26, 1.55]),
    ]),
  ];
}
