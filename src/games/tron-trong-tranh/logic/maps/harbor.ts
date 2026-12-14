import { site } from "./geometry";
export const stalls = [
  [-10, 6, 0xd73c30],
  [0, 8, 0x1c939a],
  [10, 6, 0xf69024],
];
export const masts = [-5, 2, 8];
const cargo = [
  [-7, -6],
  [-11, -3],
  [7, -5],
  [12, -7],
  [-4, 1],
  [5, 2],
  [12, 10],
  [-13, 10],
  [1, 4],
  [-13, 1],
  [12, 0],
];
export function harbor() {
  const { box, blocks } = site(0xce8647, "wood", 0);
  const dark = 0x673426,
    brass = 0xffbf49;
  // Gunwales, raised deck and cabin. Leave a central boarding gap.
  box(1, 0.29, -10.8, 21, 0.58, 4.4, 0x9a4f2d, "wood");
  for (const x of [-5, 7]) {
    box(x, 0.86, -8.7, 8, 0.56, 0.24, dark);
    box(x, 1.18, -8.7, 8, 0.08, 0.28, brass);
    for (const dx of [-3, 0, 3])
      box(x + dx, 0.95, -8.55, 0.42, 0.42, 0.12, 0x273043);
  }
  box(1, 0.85, -12.85, 21, 0.54, 0.25, dark);
  for (const x of masts) {
    box(x, 3.95, -10.8, 0.32, 6.8, 0.32, dark, "wood");
    box(x, 4.77, -10.56, 5, 3.56, 0.11, 0xfff5d7);
  }
  box(-7.3, 1.64, -11.2, 3.3, 2.12, 2.7, 0x205972, "wood");
  box(-7.3, 2.8, -11.2, 3.7, 0.2, 3, brass);
  for (const [x, z, c] of stalls) {
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        box(x + 1.95 * a, 1.32, z + 1.26 * b, 0.14, 2.64, 0.14, dark);
    for (let i = -3; i <= 3; i++) {
      const stripe = i % 2 ? 0xffefcc : c;
      box(x + i * 0.65, 2.62, z, 0.65, 0.13, 3.3, stripe);
      box(x + i * 0.65, 2.43, z - 1.62, 0.65, 0.32, 0.08, stripe);
    }
    box(x, 0.51, z + 1.28, 3.7, 1.02, 0.21, c);
    box(x, 0.44, z - 1.23, 3.7, 0.88, 0.68, 0x80462c, "wood");
    box(x, 0.92, z - 1.23, 3.9, 0.08, 0.8, brass);
  }
  for (const [x, z] of cargo) {
    for (const [dx, y] of [
      [0, 0.55],
      [1.11, 0.55],
      [0, 1.65],
    ])
      box(x + dx, y, z, 1.1, 1.1, 1.1, 0xffffff, "crate");
  }
  for (const s of [-1, 1]) {
    box(s * 15.88, 0.24, 0, 0.23, 0.48, 26, dark);
    box(0, 0.24, s * 12.92, 32, 0.48, 0.16, dark);
    for (let i = -12; i <= 12; i += 4)
      box(s * 15.86, 0.56, i, 0.28, 1.12, 0.28, 0x8b553c);
  }
  return blocks;
}
