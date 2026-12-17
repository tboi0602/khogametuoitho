import * as T from "three";
import { surface } from "../surface";

// Offset individual beds along a common fractured outline. Narrow recessed
// seams keep the strata visible even when the sun is directly overhead.
export function sandstone(seed: number, far: boolean) {
  const g = surface(),
    n = far ? 8 : 13;
  const layers = [
    [-0.38, 1.17, 0x873c30],
    [0.12, 1.12, 0xaa5034],
    [0.39, 0.98, 0xc56840],
    [0.43, 0.93, 0x934030],
    [0.49, 0.99, 0xbe5736],
    [0.87, 0.96, 0xc0613f],
    [0.95, 0.89, 0x9e4835],
    [1.03, 0.93, 0xb55133],
    [1.31, 0.89, 0xc96439],
    [1.36, 0.85, 0xab5030],
    [1.39, 0.89, 0xe28b51],
    [1.55, 0.88, 0xde7743],
    [1.66, 0.78, 0xb35233],
    [1.73, 0.85, 0xcf6740],
    [1.93, 0.82, 0xdb8152],
    [2.02, 0.69, 0xf0a265],
    [2.05, 0.005, 0xeaa069],
  ];
  let prev: T.Vector3[] = [],
    color = new T.Color();
  for (const [j, [y, r, tint]] of layers.entries()) {
    if (far && [2, 4, 7, 9, 11, 13].includes(j)) continue;
    const ring = Array.from({ length: n }, (_, i) => {
      const a = (i * 2 * Math.PI) / n + 0.14 * Math.sin(i * 7 + seed);
      const edge =
        1 + 0.1 * Math.cos(3 * a + seed) + 0.07 * Math.sin(5 * a + seed * 9);
      const w = r * (edge + 0.045 * Math.cos(a * 4 + y * 7));
      const tilt =
        0.083 * Math.cos(a + seed) + 0.044 * Math.sin(3 * a + seed + y * 1.6);
      return new T.Vector3(
        w * Math.cos(a) + 0.068 * y * Math.sin(seed + 1),
        y + tilt * Math.min(1, r * 2),
        w * Math.sin(a) * (0.91 + 0.07 * Math.sin(seed)) + 0.05 * y,
      );
    });
    const next = new T.Color(tint);
    if (prev.length) g.band(prev, ring, color, next);
    prev = ring;
    color = next;
  }
  for (let i = 1; i < n - 1; i++) g.face(prev[0], prev[i + 1], prev[i], color);
  return g.geometry();
}
