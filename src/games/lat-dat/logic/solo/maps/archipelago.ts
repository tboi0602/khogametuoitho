import { piece, type Layout } from "./arena";
import type { Vec } from "../../math";

const pieces = [piece("grass", [0, -1, 0], [16, 2, 16])];
const bushes: Vec[] = [];
for (let i = 0; i < 4; i++) {
  const yaw = (i * Math.PI) / 2;
  const pos = (x: number, y: number, z: number): Vec => [
    x * Math.cos(yaw) + z * Math.sin(yaw),
    y,
    z * Math.cos(yaw) - x * Math.sin(yaw),
  ];
  pieces.push(
    piece("grass", pos(0, -0.88, 19), [10, 1.76, 10], yaw),
    piece("bridge", pos(0, -0.13, 11), [1.85, 0.26, 6.12], yaw),
    piece("pad", pos(3.1, 0.06, 7), [1.9, 0.12, 1.8], yaw),
    piece("pad", pos(-3.1, 0.06, 15), [1.9, 0.12, 1.8], yaw + Math.PI),
    piece("rock", pos(-2.7, 1.06, 5.3), [2.5, 2.12, 1.9], yaw),
    piece("timber", pos(3.1, 1.21, 19.5), [3.2, 2.42, 0.22], yaw),
    piece("timber", pos(4.6, 1.21, 18), [0.22, 2.42, 3.1], yaw),
    piece("timber", pos(1.6, 1.21, 16.6), [0.22, 2.42, 0.22], yaw),
    piece("roof", pos(3.1, 2.55, 18), [3.7, 0.26, 3.8], yaw),
  );
  bushes.push(pos(-1.94, 0, 16.6), pos(1.55, 0, 4.5));
}

export const archipelago: Layout = {
  id: "sky-archipelago",
  revision: 3,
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
