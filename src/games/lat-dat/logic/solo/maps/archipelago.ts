import { piece, type Layout } from "./arena";
import type { Vec } from "../../math";

// Lush central floating island linked by 4 swaying rope bridges & jump pads
// to 4 outer tropical hut islands framed by boulders, trees, and climbing spires.
const pieces = [piece("grass", [0, -1, 0], [16, 2, 16])];
const bushes: Vec[] = [];

for (let i = 0; i < 4; i++) {
  const yaw = (i * Math.PI) / 2;
  const pos = (x: number, y: number, z: number): Vec => [
    x * Math.cos(yaw) + z * Math.sin(yaw),
    y,
    z * Math.cos(yaw) - x * Math.sin(yaw),
  ];
  if (i % 2 === 0) {
    // Stepped grass ridge on the central island climbing up to the two overlooks.
    pieces.push(piece("grass", pos(0, 0.8, 4.8), [1.8, 1.6, 1.6]), piece("grass", pos(0, 1.6, 3.3), [2.25, 3.2, 1.4]));
  }
  pieces.push(
    // Rocky cliffs & coastal boulders framing each outer grass island.
    piece("crag", pos(-4.85, 1.6, 15.2), [2.1, 10.2, 3.6], yaw),
    piece("crag", pos(4.1, 1.9, 22.6), [2.8, 11, 2.6], yaw),
    piece("crag", pos(2.45, 0.7, 23.5), [1.9, 7.4, 1.8], yaw),
    // Outer grass island deck + swaying suspension rope bridge + paired launch pads.
    piece("grass", pos(0, -0.88, 19), [10, 1.76, 10], yaw),
    piece("bridge", pos(0, -0.13, 11), [1.95, 0.26, 6.12], yaw),
    piece("pad", pos(3.1, 0.06, 7), [1.9, 0.12, 1.8], yaw),
    piece("pad", pos(-3.1, 0.06, 15), [1.9, 0.12, 1.8], yaw + Math.PI),
    // Central island terraced crags & natural garden boulders.
    piece("crag", pos(2.5, 2.4, 2.65), [3.3, 13.6, 3.6], yaw),
    piece("crag", pos(3.95, 0.6, 2.05), [2.4, 7.6, 2], yaw),
    piece("crag", pos(1.85, 0.2, 4.1), [1.45, 5.2, 1.8], yaw),
    piece("rock", pos(-2.7, 1.06, 5.3), [2.5, 2.12, 1.9], yaw),
    piece("rock", pos(-3.6, 0.65, 19.6), [1.65, 1.3, 1.45], yaw),
    // Tropical thatched stilt hut on each outer island (climbable walls + thick thatched roof).
    piece("timber", pos(3.1, 1.21, 19.5), [3.2, 2.42, 0.22], yaw),
    piece("timber", pos(4.6, 1.21, 18), [0.22, 2.42, 3.1], yaw),
    piece("timber", pos(1.6, 1.21, 16.6), [0.22, 2.42, 0.22], yaw),
    piece("roof", pos(3.1, 2.55, 18), [3.7, 0.26, 3.8], yaw),
  );
  bushes.push(
    pos(-1.94, 0, 16.6),
    pos(1.55, 0, 4.5),
    pos(-4.1, 0, 21.8),
    pos(5.6, 0, -5.6),
  );
}

export const archipelago: Layout = {
  id: "sky-archipelago",
  revision: 4,
  overlooks: [
    [0, 3.2, 3.3],
    [0, 3.2, -3.3],
  ],
  ascents: [
    { entry: [-5, 0, 19], heading: -1, bend: -1, name: "Mỏm Sóng" },
    { entry: [5, 0, -19], heading: 1, bend: -1, name: "Mỏm Gió" },
    { entry: [19, 0, 5], heading: 0, bend: 0, name: "Đá San Hô" },
    { entry: [-19, 0, -5], heading: 2, bend: 0, name: "Đá Vỏ Ốc" },
  ],
  killY: -5,
  starts: [
    [0, 0, -21],
    [0, 0, 21],
    [-21, 0, 0],
    [21, 0, 0],
    [-3, 0, 22],
    [3, 0, -22],
    [22, 0, 3],
    [-22, 0, -3],
    [5.8, 0, 5.8],
    [-5.8, 0, -5.8],
  ],
  pieces,
  bushes,
};
