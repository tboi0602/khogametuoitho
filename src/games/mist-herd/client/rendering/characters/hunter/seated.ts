import { shapes } from "../../shapes";
export function seated() {
  const b = shapes();
  for (const s of [-1, 1]) {
    b.rod(
      0x463543,
      [s * 0.21, 0.65, 1.49],
      [s * 0.29, 0.64, 0.74],
      0.17,
      0.136,
    );
    b.rod(
      0x332332,
      [s * 0.29, 0.64, 0.74],
      [s * 0.31, 0.15, 0.65],
      0.14,
      0.102,
    );
  }
  return b.mesh();
}
