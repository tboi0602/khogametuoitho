import { piece, type Layout } from "./arena";

// A square work deck, two long side platforms and two loading bays.
const pieces = [piece("steel", [0, -0.36, 0], [18, 0.72, 16])];
for (const sign of [-1, 1]) {
  pieces.push(
    piece("steel", [17 * sign, -0.36, 0], [10, 0.72, 24]),
    piece("steel", [0, -0.36, 16 * sign], [16, 0.72, 8]),
    piece("girder", [0, -0.18, 10 * sign], [1.65, 0.36, 4]),
    piece("girder", [10.5 * sign, -0.18, 0], [3, 0.36, 1.65]),
    piece("girder", [6 * sign, -0.18, 10 * sign], [1.4, 0.36, 4]),
    piece("girder", [10.5 * sign, -0.18, 6 * sign], [3, 0.36, 1.4]),
    // Open container, with separate walls and ceiling so projectiles can travel through.
    piece("cargo", [3.2 * sign, 1.38, 3.9 * sign], [0.18, 2.76, 5.8]),
    piece("cargo", [6.2 * sign, 1.38, 3.9 * sign], [0.18, 2.76, 5.8]),
    piece("cargo", [4.7 * sign, 2.83, 3.9 * sign], [3.18, 0.14, 5.8]),
    piece("timber", [-4.8 * sign, 0.85, 4 * sign], [3.4, 1.7, 1.6]),
    piece("timber", [4.8 * sign, 0.68, 15 * sign], [1.9, 1.36, 3.4]),
    piece("timber", [16 * sign, 0.99, -6 * sign], [4, 1.98, 1.8]),
  );
  // Two raised landings above the service lane. Leave the space below accessible.
  for (const x of [13.6, 20.4])
    for (const z of [5.7, 10.2]) {
      pieces.push(piece("girder", [x * sign, 2.5, z * sign], [0.26, 5, 0.26]));
    }
  pieces.push(
    piece("steel", [17 * sign, 2.38, 8 * sign], [8, 0.24, 5]),
    piece("steel", [19.5 * sign, 4.88, 8 * sign], [3, 0.24, 5]),
  );
  for (let i = 0; i < 10; i++) {
    pieces.push(
      piece("step", [14.4 * sign, (i + 1) * 0.25 - 0.13, (1.7 + i * 0.4) * sign], [1.95, 0.26, 0.4]),
      piece("step", [(14.2 + i * 0.4) * sign, 2.5 + (i + 1) * 0.25 - 0.13, 8.7 * sign], [0.4, 0.26, 1.6]),
    );
  }
}
export const construction: Layout = {
  id: "floating-construction",
  revision: 3,
  killY: -5,
  starts: [
    [0, 0, -16],
    [0, 0, 16],
    [-17, 0, 0],
    [17, 0, 0],
    [-18, 0, 9],
    [18, 0, -9],
    [-5, 0, 18],
    [5, 0, -18],
    [6, 0, -6],
    [-6, 0, 6],
  ],
  bushes: [],
  pieces,
};
