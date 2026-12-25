import { piece, type Layout } from "./arena";

const pieces = [piece("plaza", [0, -1, 0], [26, 2, 24])];
for (const side of [-1, 1]) {
  // The only routes out to the smaller islands have open sides.
  pieces.push(
    piece("step", [15 * side, -0.24, 0], [4, 0.48, 2.1]),
    piece("plaza", [19 * side, -0.85, 0], [4, 1.7, 6]),
    piece("step", [0, -0.24, 13.5 * side], [2.2, 0.48, 3]),
    piece("plaza", [0, -0.7, 17 * side], [6, 1.4, 4]),
    piece("stone", [9 * side, 1.5, 6 * side], [5, 3, 4]),
    piece("stone", [4 * side, 1, 4 * side], [3, 2, 0.55]),
    piece("stone", [5.25 * side, 0.72, 3 * side], [0.5, 1.44, 1.5]),
    piece("pillar", [-6 * side, 1.7, 5 * side], [1.2, 3.4, 1.2]),
    piece("pillar", [-9 * side, 1.2, 6.5 * side], [1.15, 2.4, 1.15]),
    piece("pillar", [-6.6 * side, 0.46, 7.3 * side], [3, 0.92, 0.98], 0.38),
  );
  for (let i = 0; i < 12; i++) {
    const height = (i + 1) * 0.25;
    pieces.push(piece("step", [9 * side, height / 2, (i * 0.45 - 1.175) * side], [2.6, height, 0.45]));
  }
}
export const ruins: Layout = {
  id: "sky-ruins",
  revision: 3,
  killY: -5,
  starts: [
    [0, 0, -10],
    [0, 0, 10],
    [-11, 0, 3.5],
    [11, 0, -3.5],
    [-9, 0, 9],
    [9, 0, -9],
    [-3, 0, -9],
    [3, 0, 9],
    [3, 0, -9],
    [-3, 0, 9],
  ],
  bushes: [
    [-4, 0, 6.6],
    [4, 0, -6.6],
    [6.7, 0, 8.9],
    [-6.7, 0, -8.9],
    [-11.6, 0, 0.4],
    [11.6, 0, -0.4],
  ],
  pieces,
};
