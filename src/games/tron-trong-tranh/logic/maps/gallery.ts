import { site } from "./geometry";
// Two-sided, nearly floor-level canvases. The trim is flush with the painted face.
export const panels = [
  [0, -8, 8, 4.3],
  [-10, -9, 5.6, 3.4],
  [10, -9, 5.6, 3.4],
  [-8, -1, 6, 3.65],
  [8, -1, 6, 3.65],
  [0, 3, 6.4, 3.6],
  [-10, 8, 7, 4],
  [10, 8, 7, 4],
  [0, 11, 7.6, 4],
];
export function gallery() {
  const { box, blocks } = site(0xbb7945, "wood", 0x224451, 5.6);
  for (const [x, z, w, h] of panels) {
    box(x, h / 2 + 0.08, z, w + 0.26, h + 0.16, 0.24, 0x502c26);
    for (const s of [-1, 1]) {
      box(
        x + (s * (w + 0.11)) / 2,
        h / 2 + 0.08,
        z,
        0.11,
        h + 0.16,
        0.26,
        0xf3b545,
      );
      box(x, s > 0 ? h + 0.12 : 0.04, z, w, 0.08, 0.26, 0xf3b545);
    }
  }
  for (const s of [-1, 1]) {
    for (const z of [-5, 4]) {
      box(s * 13, 2.8, z, 0.52, 5.6, 4.6, 0xb64836);
      box(s * 13, 0.16, z, 0.8, 0.32, 4.9, 0xf4db9d);
    }
    for (const x of [-4.1, 4.1])
      box(x, 1.36, s * 5.5, 0.2, 2.72, 3.4, 0x287570);
    for (const x of [-8, 8]) {
      box(x, 0.54, s * 4.6, 3, 0.12, 0.8, 0x40212b);
      for (const a of [-1, 1])
        box(x + a * 1.3, 0.24, s * 4.6, 0.18, 0.48, 0.65, 0xbd843a);
    }
  }
  return blocks;
}
