import type { Vec } from "../../math";
import type { BombSize } from "../../mode";
import { piece, type Piece } from "./arena";
import { localPoint } from "./ascent";

// Identical bevels and walkable tops for the rendered strata and the Rapier hull.
const outline = [
  [-0.5, -0.21],
  [-0.37, -0.45],
  [0.03, -0.5],
  [0.39, -0.43],
  [0.5, -0.13],
  [0.48, 0.27],
  [0.27, 0.49],
  [-0.14, 0.5],
  [-0.41, 0.39],
  [-0.49, 0.16],
];

export function sandstoneRings([w, h, d]: Vec): Vec[][] {
  const cut = Math.min(0.24, h * 0.22);
  return [
    [-h / 2, 0.92],
    [-h / 2 + cut, 1],
    [h / 2 - cut, 0.95],
    [h / 2, 0.82],
  ].map(([y, k]) => outline.map(([u, v]): Vec => [u * w * k, y, v * d * k]));
}

// The two faces are open. A pursuer can cut through the arch or follow either
// trail of short jumps to the ridge. Cover on the crest faces the bridge.
function arch(origin: Vec, yaw: number): Piece[] {
  const shelf = (x: number, z: number, base: number, top: number, w: number, d: number, tilt = 0) =>
    piece("sandstone", localPoint(origin, yaw, x, (base + top) / 2, z), [w, top - base, d], yaw + tilt);
  const pieces = [
    shelf(0, 0, 2.46, 3.28, 8.1, 4.1),
    shelf(0.23, -0.79, 3.22, 5.36, 3.15, 1.72, -0.13),
    shelf(-1.29, -0.92, 3.22, 4.46, 1.72, 1.53, 0.22),
  ];
  for (const side of [-1, 1]) {
    pieces.push(
      shelf(side * 2.69, 0, -0.12, 2.56, 2.7, 3.82, side * 0.07),
      shelf(side * 4.45, side * 0.24, -0.08, 2.46, 2.56, 3.53, -side * 0.09),
      shelf(side * 6.23, side * 0.43, -0.08, 1.64, 2.46, 3.14, side * 0.14),
      shelf(side * 7.97, side * 0.18, -0.08, 0.82, 2.38, 2.76, -side * 0.25),
    );
  }
  return pieces;
}

export function quarryRidges(size: BombSize): Piece[] {
  const pieces: Piece[] = [];
  for (const side of [-1, 1]) {
    const compact = size === "small";
    const z = size === "medium" ? 12.8 : 16;
    pieces.push(
      ...(compact ? arch([side * 10.95, 0, 0], (side * Math.PI) / 2) : arch([0, 0, side * z], side > 0 ? 0 : Math.PI)),
    );
    if (!compact) {
      // Offset the two spurs so there is no straight sight line along the flanks.
      const x = side * (size === "medium" ? 10.85 : 13.1);
      const end = side * (size === "medium" ? 6.04 : 7.8);
      pieces.push(
        piece("sandstone", [x, 1.56, end], [3.56, 3.22, 4.15], side * 0.31),
        piece("sandstone", [x + side * 1.83, 0.99, end + side * 1.15], [2.49, 2.12, 3.6], -0.23),
        piece("sandstone", [x + side * 2.53, 0.43, end - side * 1.2], [2.1, 0.96, 2.63], 0.27),
        piece("rock", [x - side * 0.58, 3.28, end + side * 0.45], [1.96, 1.79, 1.85]),
      );
    }
    if (size === "large") {
      pieces.push(...arch([side * 17.2, 0, -side * 10.6], (side * Math.PI) / 2));
    }
  }
  return pieces;
}
