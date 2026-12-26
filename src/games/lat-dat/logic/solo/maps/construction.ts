import { piece, type Layout } from "./arena";

// Multi-deck floating concrete worksite connected by wooden plank bridges & steel girders,
// framed by unfinished building frames, scaffolding decks, and open work bays.
const pieces = [piece("steel", [0, -0.36, 0], [18, 0.72, 16])];

for (const sign of [-1, 1]) {
  pieces.push(
    // Two long side concrete decks and two outer loading bays.
    piece("steel", [17 * sign, -0.36, 0], [10, 0.72, 24]),
    piece("steel", [0, -0.36, 16 * sign], [16, 0.72, 8]),
    // Wide wooden plank & steel bridges linking the central deck to outer slabs.
    piece("girder", [0, -0.18, 10 * sign], [2.1, 0.36, 4]),
    piece("girder", [10.5 * sign, -0.18, 0], [3, 0.36, 2.1]),
    piece("girder", [6 * sign, -0.18, 10 * sign], [1.65, 0.36, 4]),
    piece("girder", [10.5 * sign, -0.18, 6 * sign], [3, 0.36, 1.65]),
    // Cut-stone quarry mounds along the outer edges.
    piece("crag", [20.8 * sign, 2.8, -3.3 * sign], [3.6, 14.6, 4.4]),
    piece("crag", [20.2 * sign, 1.6, -6.2 * sign], [3.4, 9.4, 3.2]),
    piece("crag", [-7.1 * sign, 1.8, 14 * sign], [3, 11, 3.6]),
    // Stacked timber & pallet cover loads beside the raised bays.
    piece("timber", [12.95 * sign, 0.77, -8 * sign], [1.8, 1.54, 3]),
    piece("timber", [14.75 * sign, 1.55, -8.6 * sign], [1.8, 3.1, 2.4]),
    // Central quarry outcrops beside the open work containers.
    piece("crag", [-5.8 * sign, 2.1, 1.45 * sign], [4, 12.2, 3.4]),
    piece("crag", [-7.3 * sign, 0.8, 2.35 * sign], [2.5, 7.2, 3]),
    piece("timber", [7.15 * sign, 0.75, 4.5 * sign], [1.73, 1.5, 2.1]),
    // Open steel/concrete work container — projectiles pass straight through while side walls give cover.
    piece("cargo", [3.2 * sign, 1.38, 3.9 * sign], [0.18, 2.76, 5.8]),
    piece("cargo", [6.2 * sign, 1.38, 3.9 * sign], [0.18, 2.76, 5.8]),
    piece("cargo", [4.7 * sign, 2.83, 3.9 * sign], [3.18, 0.14, 5.8]),
    // Additional timber & pallet cover blocks matching the clustered worksite layout.
    piece("timber", [-4.8 * sign, 0.85, 4 * sign], [3.4, 1.7, 1.6]),
    piece("timber", [4.8 * sign, 0.68, 15 * sign], [1.9, 1.36, 3.4]),
    piece("timber", [16 * sign, 0.99, -6 * sign], [4, 1.98, 1.8]),
  );

  // Two raised scaffolding landings above the side work deck (space underneath stays open).
  for (const x of [13.6, 20.4]) {
    for (const z of [5.7, 10.2]) {
      pieces.push(piece("girder", [x * sign, 2.5, z * sign], [0.26, 5, 0.26]));
    }
  }
  pieces.push(
    piece("steel", [17 * sign, 2.38, 8 * sign], [8, 0.24, 5]),
    piece("steel", [20 * sign, 4.88, 8 * sign], [4, 0.24, 5]),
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
  revision: 4,
  overlooks: [
    [4.7, 2.9, 4.3],
    [-4.7, 2.9, -4.3],
  ],
  ascents: [
    { entry: [0, 0, -20], heading: 2, bend: 0, name: "Cẩu Bắc" },
    { entry: [0, 0, 20], heading: 0, bend: 0, name: "Cẩu Nam" },
    { entry: [22, 5, 7.5], heading: 1, bend: 1, name: "Giàn Đông" },
    { entry: [-22, 5, -7.5], heading: -1, bend: 1, name: "Giàn Tây" },
  ],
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
