import { piece } from "./arena";
import type { Flat } from "./orchard";

export const GATE_CENTERS = [-10, 0, 10];
export const FRONT = 5.95;
export const GATE_HALF = 1.95;
export const FENCE_HEIGHT = 2.4;

export function gardenFence(width: number) {
  const edge = width / 2 - 4;
  const span = edge + FRONT;
  const middle = (FRONT - edge) / 2;
  const pieces = [
    piece("girder", [0, FENCE_HEIGHT / 2, -edge], [edge * 2, FENCE_HEIGHT, 0.23]),
    ...[-1, 1].map((side) => piece("girder", [side * edge, FENCE_HEIGHT / 2, middle], [0.23, FENCE_HEIGHT, span])),
  ];
  let start = -edge;
  for (const x of [...GATE_CENTERS, edge + GATE_HALF]) {
    const end = x - GATE_HALF;
    pieces.push(piece("girder", [(start + end) / 2, FENCE_HEIGHT / 2, FRONT], [end - start, FENCE_HEIGHT, 0.23]));
    if (end === edge) break;
    for (const side of [-1, 1]) pieces.push(piece("plaza", [x + side * GATE_HALF, 1.47, FRONT], [0.32, 2.94, 0.42]));
    pieces.push(piece("plaza", [x, 3.17, FRONT], [4.85, 0.63, 1.35]));
    start = x + GATE_HALF;
  }
  return { edge, pieces };
}
export const insideYard = (edge: number, p: Flat) => Math.abs(p.x) < edge && p.z < FRONT && p.z > -edge;
