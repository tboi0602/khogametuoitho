import type { Box } from "./maps/geometry";
import { expandSchool } from "./campus";
export const blocks: Box[] = [];
function block(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: number,
) {
  blocks.push({ x, y, z, w, h, d, color });
}
for (const [height, y, color] of [
  [1.05, 0.525, 2],
  [2.55, 2.325, 1],
]) {
  for (const sign of [-1, 1]) {
    block(-1.5, y, sign * 5.1, 11, height, 0.2, color);
    block(10.8, y, sign * 5.1, 8.4, height, 0.2, color);
    for (const z of [-3.2, 3.2])
      block(sign < 0 ? -7.1 : 15.1, y, z, 0.2, height, 3.6, color);
    block(7, y, sign * 4.55, 0.2, height, 0.9, color);
  }
  block(7, y, 0, 0.2, height, 3.8, color);
  block(0, y, 1.65, 7, height, 0.14, color);
}
expandSchool(block);
for (const sign of [-1, 1]) {
  block(5.3, 3.1, sign * 5.1, 2.6, 1, 0.2, sign === 1 ? 10 : 18);
  block(sign < 0 ? -7.1 : 15.1, 3.1, 0, 0.2, 1, 2.8, sign === 1 ? 11 : 12);
}
// Blackboard and cork board
block(-3.7, 1.66, -4.91, 4.8, 1.98, 0.15, 6);
block(-3.7, 1.66, -4.82, 4.62, 1.8, 0.04, 16);
block(-3.7, 0.7, -4.77, 4.9, 0.08, 0.24, 5);
block(2, 1.8, -4.93, 2.9, 1.88, 0.12, 5);
for (let i = 0; i < 7; i++)
  block(
    0.88 + i * 0.365,
    1.7 + (i % 3) * 0.18,
    -4.84,
    0.306,
    0.54,
    0.04,
    [7, 15, 12, 9][i % 4],
  );
for (const z of [-2.9, 3.4]) {
  block(-6.94, 1.94, z, 0.1, 2.04, 2.35, 0);
  block(-6.86, 1.94, z, 0.06, 1.91, 2.24, 9);
  for (const offset of [-0.95, 0, 0.95])
    block(-6.79, 1.94, z + offset, 0.08, 1.95, 0.09, 0);
  for (let i = 0; i < 4; i++)
    block(-6.72, 1.87, z + 0.6 + i * 0.145, 0.14, 2.28, 0.145, i % 2 ? 10 : 9);
}
// Solid desks with a recessed wood base
for (const z of [-2.27, 0.08])
  for (const x of [-4.1, -1.7, 1.75, 4.15]) {
    block(x, 0.37, z, 1.36, 0.74, 0.62, 6);
    block(x, 0.79, z, 1.55, 0.1, 0.76, 5);
    block(x - 0.37, 0.858, z, 0.4, 0.035, 0.31, x > 0 ? 9 : 15);
  }
for (const x of [-4.7, 0]) {
  block(x, 0.72, 4.67, 3.32, 1.44, 0.66, 14);
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 2; j++) {
      block(
        x + (i - 2) * 0.65,
        0.39 + j * 0.69,
        4.32,
        0.56,
        0.54,
        0.12,
        [8, 3, 10, 7, 12][(i + 2 * j) % 5],
      );
      block(x + (i - 2) * 0.65, 0.52 + j * 0.69, 4.245, 0.19, 0.05, 0.035, 15);
    }
  block(x, 1.48, 4.65, 3.45, 0.09, 0.71, 5);
}
// Two open passages to the reading room. The tables leave a crawl space.
for (const sign of [-1, 1]) {
  block(7, 3.06, sign * 3, 0.2, 1.08, 2.2, 1);
  for (const z of [1.9, 4.1]) block(7, 1.26, sign * z, 0.29, 2.52, 0.13, 6);
  block(7, 2.51, sign * 3, 0.29, 0.15, 2.3, 6);
  for (const x of [9.3, 12.9]) {
    block(x, 1.15, sign * 4.77, 3.3, 2.3, 0.46, 14);
    for (const edge of [-1, 1])
      block(x + edge * 1.58, 1.16, sign * 4.45, 0.14, 2.32, 0.25, 6);
    for (let i = 0; i < 5; i++)
      block(x, 0.09 + i * 0.55, sign * 4.42, 3.3, 0.08, 0.29, 5);
  }
  const x = sign > 0 ? 10 : 12,
    z = sign * 1.95;
  block(x, 0.55, z, 2.7, 0.13, 1.22, 5);
  for (const side of [-1, 1])
    block(x + side * 1.2, 0.245, z, 0.13, 0.49, 1.06, 6);
  block(x - 0.63, 0.67, z, 0.43, 0.11, 0.3, 16);
  block(x + 0.58, 0.64, z - 0.3, 0.32, 0.07, 0.44, 7);
}
for (const z of [-3.15, 3.15]) {
  block(14.96, 1.94, z, 0.08, 2.32, 2.62, 0);
  block(14.9, 1.94, z, 0.06, 2.13, 2.44, 9);
  block(14.8, 0.84, z, 0.38, 0.12, 2.74, 5);
}
for (let j = 0; j < 4; j++)
  block(6.84, 0.9, -1.395 + j * 0.93, 0.14, 1.8, 0.91, [7, 8, 2, 9][j]);
block(11, 1.8, 0, 0.52, 3.6, 0.52, 6);
block(11, 0.17, 0, 0.78, 0.34, 0.78, 14);
block(8.25, 0.43, 0.2, 1.4, 0.86, 0.8, 16);
block(13.89, 0.33, 2.88, 1.1, 0.66, 1.1, 6);
