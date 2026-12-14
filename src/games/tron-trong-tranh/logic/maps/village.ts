import { site } from "./geometry";
export const houses = [
  [-9, -8, 0xa04032],
  [9, -8, 0x277c7b],
  [-12, 2, 0x254964],
  [12, 2, 0x992d38],
  [-6, 10, 0x336660],
  [6, 10, 0xad4a30],
];
export const blossoms = [
  [-5, -8],
  [5, -8],
  [-9, 6],
  [9, 6],
  [-14, -4],
  [14, -4],
  [2, 6],
  [-2, 2],
];
export const gates = [-8, 4];
export function village() {
  const { box, blocks } = site(0xe9c791, "tile", 0);
  const red = 0xc43321,
    ink = 0x2b283a,
    wood = 0x61332a;
  for (const z of gates) {
    for (const s of [-1, 1]) {
      box(2.2 * s, 2, z, 0.4, 4, 0.43, red);
      box(2.2 * s, 0.38, z, 0.52, 0.76, 0.55, ink);
      box(2.2 * s, 0.81, z, 0.47, 0.1, 0.47, 0xffb537);
    }
    box(0, 3.23, z, 6.3, 0.23, 0.3, red);
    box(0, 3.94, z, 7, 0.32, 0.59, red);
    box(0, 4.2, z, 7.5, 0.2, 0.79, ink);
    box(0, 3.57, z, 0.62, 0.9, 0.42, 0x33344a);
  }
  for (const [x, z, accent] of houses) {
    const dir = z > 5 ? -1 : 1;
    box(x, 1.57, z, 5, 3.14, 3.6, 0xffdb96);
    box(x, 0.32, z, 5.05, 0.64, 3.65, accent);
    box(x, 1.35, z + 1.84 * dir, 4.7, 2.36, 0.1, 0xffecd0, "paper");
    for (const dx of [-2.42, -0.9, 0.9, 2.42])
      box(x + dx, 1.54, z + dir * 1.89, 0.14, 3.08, 0.22, wood);
    for (const dx of [-2.42, 2.42])
      box(x + dx, 1.45, z + dir * 2.85, 0.17, 2.9, 0.17, red);
    box(x, 2.9, z + dir * 2.3, 5.6, 0.22, 1.8, accent);
    for (let j = 0; j < 4; j++)
      box(
        x,
        3.29 + 0.36 * j,
        z,
        6.35 - 0.78 * j,
        0.36,
        4.8 - 0.92 * j,
        j === 0 ? ink : 0x384557,
        "roof",
      );
    box(x, 4.7, z, 4, 0.12, 0.52, accent);
    for (let i = -2; i <= 2; i++)
      box(x + i * 0.48, 2.39, z + dir * 2.97, 0.46, 0.84, 0.06, accent);
  }
  for (const [x, z] of blossoms) {
    box(x, 1.65, z, 0.44, 3.3, 0.44, wood);
    box(x, 3.7, z, 2.25, 1.4, 2.25, 0xf691a5);
  }
  for (const s of [-1, 1]) {
    box(15.8 * s, 1, 0, 0.4, 2, 26, 0xf1cb94);
    box(15.74 * s, 2.13, 0, 0.52, 0.26, 26, ink, "roof");
    box(0, 1.2, s * 12.79, 31.6, 2.4, 0.42, 0xe0ad83);
    box(0, 2.51, s * 12.74, 31.6, 0.22, 0.52, ink, "roof");
    for (const z of [-2, 5]) {
      box(s * 6, 0.96, z, 3.2, 1.92, 0.16, 0xefe0b3, "paper");
      for (const dx of [-1.64, 1.64])
        box(s * 6 + dx, 1, z, 0.13, 2, 0.22, wood);
    }
  }
  return blocks;
}
