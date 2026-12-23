import type { MapId } from "./maps";
import type { Point } from "./forest";

type Oval = { x: number; z: number; rx: number; rz: number };
function oval(x: number, z: number, rx: number, rz: number) {
  return { x, z, rx, rz };
}
export const lakes: Record<MapId, Oval[]> = {
  oak: [oval(30, -13, 7, 6.7), oval(-26, 17, 5.2, 4.4)],
  snow: [],
  bloom: [oval(0, -6, 9, 7), oval(6, -9, 6, 5)],
  glow: [
    oval(-18, -12, 5, 14),
    oval(-12, -21, 9, 6),
    oval(12, 2, 6, 11),
    oval(21, 8, 10, 5),
    oval(-17, 22, 8, 6),
    oval(21, -24, 6, 6),
  ],
  canyon: [],
  cove: [
    oval(-37, -8, 25, 13),
    oval(38, -14, 24, 15),
    oval(25, 33, 13, 15),
    oval(-36, 34, 16, 10),
  ],
  mangrove: [
    oval(-26, -22, 10.5, 8.2),
    oval(26, 6, 9.5, 8.8),
    oval(-24, 16, 8.4, 7.2),
    oval(22, -25, 9.2, 6.8),
    oval(-4, -27, 8.5, 5.4),
  ],
};
export const iceFields = [
  oval(0, -6, 13, 11),
  oval(-23, 12, 7, 12),
  oval(24, -22, 10, 6),
];
export function radius(p: Point, l: Oval) {
  return ((p.x - l.x) / l.rx) ** 2 + ((p.z - l.z) / l.rz) ** 2;
}
export const icy = (p: Point, map: MapId) =>
  map === "snow" && iceFields.some((l) => radius(p, l) < 1);

// Compact, smooth mounds. Keep the lodge, the shores and the ice level.
const hills: Record<MapId, number[][]> = {
  oak: [],
  snow: [
    [-25, -16, 11, 15, 3.4],
    [21, 9, 12, 15, 2.7],
    [0, -30, 20, 10, 2.9],
    [-12, 32, 13, 8, 1.7],
  ],
  bloom: [
    [-22, -5, 10, 24, 2.8],
    [23, -5, 10, 24, 2.6],
    [0, -28, 23, 12, 2.2],
  ],
  glow: [
    [-1, 1, 6, 10, 1.2],
    [22, 25, 14, 10, 2.2],
    [-32, -9, 8, 16, 2.4],
  ],
  canyon: [
    [-18, -6, 10, 30, 3.5],
    [20, -14, 10, 23, 3.2],
    [1, -29, 9, 10, 2.1],
    [12, 30, 19, 9, 2.5],
  ],
  cove: [
    [0, -9, 11, 19, 2.4],
    [-16, 14, 10, 9, 1.6],
    [22, 9, 14, 7, 1.3],
  ],
  mangrove: [
    [-14, 4, 7.5, 7, 1.35],
    [16, -21, 9, 7, 1.6],
    [18, 26, 9, 7, 1.3],
    [-13, -31, 10, 6.5, 1.45],
  ],
};
export function relief(p: Point, map: MapId) {
  let height = 0;
  for (const [x, z, rx, rz, h] of hills[map]) {
    const k = 1 - ((p.x - x) / rx) ** 2 - ((p.z - z) / rz) ** 2;
    if (k > 0) height += h * k * k;
  }
  return height;
}
export function pathDistance(x: number, z: number, map: MapId = "oak") {
  switch (map) {
    case "snow":
      return Math.abs(x + 7 * Math.sin(z * 0.16)) - 1.65;
    case "bloom":
      return (
        Math.min(
          Math.abs(Math.hypot(x, z + 6) - 13.5),
          Math.abs(x) + Math.max(0, 11 - Math.abs(z + 6)),
        ) - 1.32
      );
    case "glow":
      return (
        Math.min(
          Math.abs(x + 6 * Math.sin((z - 12) * 0.135)),
          Math.abs(z + 8 + 4 * Math.sin(x * 0.14)),
        ) - 0.9
      );
    case "canyon":
      return Math.abs(x - 5 * Math.sin((z - 12) * 0.195)) - 2.3;
    case "cove":
      return Math.abs(Math.abs(x) - Math.max(0, 10 - z) * 0.25) - 1.05;
    case "mangrove":
      return Math.abs(x + 3.5 * Math.sin((z - 14) * 0.14)) - 1.15;
    default:
      return (
        Math.abs(x - 2 * Math.sin(z * 0.33)) -
        (1.09 + 0.12 * Math.sin(z * 2.9) + 0.08 * Math.cos(z * 5.73))
      );
  }
}
