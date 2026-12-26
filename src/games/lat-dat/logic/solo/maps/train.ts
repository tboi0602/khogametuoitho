import type { Vec, V3 } from "../../math";
import { piece, type Arena } from "./arena";

// Everything simulated by Rapier is in train space. Only the countryside moves.
export const JOURNEY = 180;
export const REVIVE = 10;
export const TRACK_SPEED = 12;
export const CAR_WIDTH = 10;
export const CAR_LENGTH = 10.8;
export const GAP = 1.8;
export const CAR_SPACING = CAR_LENGTH + GAP;
export const STORE_Z = -CAR_SPACING;
export const CARS = [STORE_Z, 0, CAR_SPACING];
export const HEAP = { xRadius: 4.18, zRadius: 3.36, z: STORE_Z - 0.96, height: 2.42, top: 0.18, sides: 20 };
export const LOOSE_COAL = 18;
export const COAL_LIMIT = LOOSE_COAL + 24;
export const ENGINE_Z = 14;
export const FIREBOX = { halfWidth: 1.84, height: 2.88, depth: 3, danger: 1.45 };

export function insideFurnace(p: V3, depth: number) {
  return Math.abs(p.x) < FIREBOX.halfWidth && p.y >= 0 && p.y < FIREBOX.height
    && p.z >= ENGINE_Z + depth && p.z <= ENGINE_Z + FIREBOX.depth;
}

export function onEngineCar(p: V3, grounded: boolean) {
  return grounded && p.y > 0 && Math.abs(p.x) <= CAR_WIDTH / 2 && Math.abs(p.z - CAR_SPACING) <= CAR_LENGTH / 2;
}

export function inTender(p: V3) {
  return Math.abs(p.z - STORE_Z) <= CAR_LENGTH / 2 && Math.abs(p.x) <= CAR_WIDTH / 2;
}

// The collision hull, the visible mound and the rolling coal share one slope.
export function heapPoint(angle: number, radius: number): Vec {
  return [Math.sin(angle) * radius * HEAP.xRadius,
    HEAP.height * Math.min(1, (1 - radius) / (1 - HEAP.top)),
    HEAP.z + Math.cos(angle) * radius * HEAP.zRadius];
}

// All seats start safely on the centre flatcar, facing the coal tender.
const starts: Vec[] = [
  [-1.35, 0, -1.9], [1.35, 0, -1.9], [-1.35, 0, 0.2], [1.35, 0, 0.2],
  [-1.35, 0, 2.5], [1.35, 0, 2.5], [-3.48, 0, -2.7], [3.48, 0, -2.7],
  [-3.48, 0, 2.7], [3.48, 0, 2.7],
];

// The two shovels are the only fixed pickups. Coal moves freely on the tender.
export const supplies = [-1, 1].map(side => ({ at: [side * 3.72, 1.18, 0] as Vec, kind: "shovel" as const }));

const sideWidth = 4.45 - FIREBOX.halfWidth;
export const train: Arena = {
  id: "coal-express", revision: 3, killY: -1.7, starts, props: [], bushes: [], ascents: [], overlooks: [],
  pieces: [
    ...CARS.map(z => piece("timber", [0, -0.4, z], [CAR_WIDTH, 0.8, CAR_LENGTH])),
    // No walkable couplers. The middle of the cab is a real, open firebox.
    ...[-1, 1].flatMap(side => [
      piece("steel", [side * (FIREBOX.halfWidth + sideWidth / 2), 1.8, ENGINE_Z + 1.6], [sideWidth, 3.6, 3.2]),
      piece("cargo", [side * 4.43, 0.49, 0], [1.1, 0.98, 2.5]),
      piece("steel", [side * 4.84, 0.86, STORE_Z], [0.28, 1.72, 10.6]),
    ]),
    piece("steel", [0, 0.86, STORE_Z - 5.18], [9.4, 1.72, 0.28]),
    piece("steel", [0, FIREBOX.height + 0.36, ENGINE_Z + 1.6], [FIREBOX.halfWidth * 2, 0.72, 3.2]),
    piece("steel", [0, FIREBOX.height / 2, ENGINE_Z + FIREBOX.depth + 0.1], [FIREBOX.halfWidth * 2, FIREBOX.height, 0.2]),
  ],
  drops: supplies.map(({ at }) => ({ at, tier: "common", locked: false })),
};
