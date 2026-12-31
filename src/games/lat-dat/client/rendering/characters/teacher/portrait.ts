import type { CampusMesh } from "../../arena/school/campus-mesh";
import { surfaceGrid } from "../../arena/school/parametric-surface";
import photo from "./co-giao.png";

// From jaw to crown: source row, left/right temple and depth of the skull (m).
const contours = [
  [197, 272, 287, 0.028],
  [192, 263, 296, 0.05],
  [184, 254, 303, 0.066],
  [174, 249, 308, 0.077],
  [163, 246, 311, 0.084],
  [155, 244, 312, 0.088],
  [145, 241, 313, 0.092],
  [138, 241, 313, 0.093],
  [131, 241, 313, 0.094],
  [117, 242, 312, 0.09],
  [107, 243, 309, 0.079],
  [98, 249, 304, 0.062],
  [91, 256, 298, 0.049],
  [87, 264, 292, 0.036],
  [85, 274, 284, 0.017],
];
export function portrait(m: CampusMesh) {
  const hair = "#241c24",
    skin = "#bb836b";
  m.rod(skin, [0, 1.311, -0.018], [0, 1.484, 0.001], 0.052);
  // Enlarge about the jaw so the neck stays inside the collar.
  m.local([-0.014, -1.39 * 0.15, 0.013], [1.25, 1.15, 1.16], () => {
    for (const s of [-1, 1]) {
      m.ball(skin, s * 0.072, 1.482, -0.016, 0.008, 0.022, 0.014);
      m.ball("#ffe4b0", s * 0.075, 1.463, -0.009, 0.0045, 0.006, 0.0045);
    }
    // Half-round face with a bridge, cheeks, lips and chin. Sample the original
    // photograph on this surface only; the nape, bun and ponytail are separate.
    const head = surfaceGrid(40, contours.length - 1, (u, _v, _i, j) => {
      const [row, left, right, depth] = contours[j];
      const a = (u - 0.5) * Math.PI;
      const f = Math.sin(a);
      const px = (left + right + (right - left) * f) / 2;
      const relief = (cx: number, cy: number, rx: number, ry: number) =>
        Math.exp(-(((px - cx) / rx) ** 2 + ((row - cy) / ry) ** 2));
      const nose = 0.018 * relief(279, 155, 5.4, 7) + 0.009 * relief(279, 145, 4, 13);
      const cheeks = 0.005 * (relief(260, 155, 10, 10) + relief(298, 155, 10, 10));
      const chin = 0.021 * relief(279, 194, 16, 12) + 0.006 * relief(279, 172, 14, 6);
      return [
        (px - 278) * 0.00211,
        1.62 - (row - 85) * 0.00203,
        (row > 174 ? 0.0018 * (row - 174) : 0) + depth * Math.cos(a) ** 0.79 + nose + cheeks + chin - 0.015,
        px / photo.width,
        1 - row / photo.height,
      ];
    });
    m.geometry(head, m.picture(photo.src));
    m.ball(hair, 0, 1.472, -0.046, 0.071, 0.083, 0.067);
    m.ball(hair, 0, 1.535, -0.033, 0.078, 0.087, 0.083);
    m.ball(hair, 0, 1.472, -0.107, 0.046, 0.047, 0.052);
    m.ball(hair, -0.009, 1.405, -0.108, 0.047, 0.087, 0.04);
    m.ball(hair, 0.01, 1.348, -0.115, 0.037, 0.066, 0.032);
    for (let i = 0; i < 11; i++) {
      const a = i * 0.008 - 0.04;
      m.rod(i % 3 ? hair : "#39282a", [a, 1.441, -0.13], [a + 0.022, 1.29 + Math.cos(i * 3.2) * 0.015, -0.121], 0.005);
    }
  });
}
