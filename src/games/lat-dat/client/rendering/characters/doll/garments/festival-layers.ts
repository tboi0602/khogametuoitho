import * as T from "three";
import type { FestivalCut } from "../../../../../logic/festival-pieces";
import { HIP_X } from "../../../../../logic/ragdoll/anatomy";
import { cream, spine, tint, type Fabric, type Row } from "./fabric";

const gold = new T.Color("#ffcf55");

// Front and back panels are open at the hips, leaving the silk trousers
// visible from both sides. The lining and hem share the moving skirt range.
function silk(f: Fabric, color: T.Color) {
  const rows: Row[] = [
    [0.578, 0.228, 0.251],
    [0.618, 0.226, 0.244],
    [0.69, 0.225, 0.231],
    [0.835, 0.218, 0.235, 0.014],
    [0.94, 0.237, 0.298, 0.039],
    [1.016, 0.212, 0.335, 0.052],
  ];
  const lining = tint(color, -0.22);
  for (const side of [-1, 1]) {
    for (const inside of [false, true]) {
      for (const [j, [y, w, d, z = 0]] of rows.entries()) {
        for (let i = 0; i <= 16; i++) {
          const u = (i - 8) / 8;
          const paint = inside ? lining : j === 0 || Math.abs(u) === 1 ? gold : color;
          const v = f.point(side * w * u, y, z + side * (d * (1 - 0.32 * u * u) - (inside ? 0.006 : 0)), paint, spine);
          if (!i || !j) continue;
          if (inside) {
            f.addTriangle(v - 18, v - 1, v - 17);
            f.addTriangle(v - 17, v - 1, v);
          } else {
            f.addTriangle(v - 18, v - 17, v - 1);
            f.addTriangle(v - 17, v, v - 1);
          }
        }
      }
    }
  }
}

export function festivalLayers(f: Fabric, cut: FestivalCut, color: T.Color, top: T.Color) {
  if (cut === "summer") return;
  if (cut === "rescue") {
    for (const side of ["L", "R"] as const) {
      const x = side === "L" ? HIP_X : -HIP_X;
      for (const [y, h, r, c] of [
        [0.244, 0.083, 0.155, new T.Color("#edfd53")],
        [0.27, 0.031, 0.159, cream],
      ] as const)
        f.loft(
          `shin${side}`,
          [
            [y, r, r, 0, x],
            [y + h, r, r, 0, x],
          ],
          c,
          16,
        );
    }
    return;
  }
  const start = f.count;
  if (cut === "silk") silk(f, top);
  else {
    const full = cut === "gown",
      narrow = cut === "skirt";
    const hem = full ? 0.496 : narrow ? 0.523 : 0.602;
    const w = full ? 0.458 : narrow ? 0.337 : 0.396,
      d = full ? 0.369 : narrow ? 0.262 : 0.311;
    const shell: Row[] = [
      [hem + 0.017, w - 0.029, d - 0.03],
      [hem, w, d],
      [hem + 0.065, w - 0.012, d - 0.014],
      [0.708, 0.33 + (w - 0.33) * 0.41, 0.258 + (d - 0.26) * 0.45],
      [0.836, 0.316, 0.244, 0.013],
      [0.94, 0.304, 0.302, 0.038],
      [0.987, 0.288, 0.323, 0.048],
      [1.021, 0.249, 0.302, 0.052],
    ];
    f.loft(spine, shell, color, 32);
    f.loft(spine, [...shell].reverse(), tint(color, -0.2), 32);
    f.loft(
      spine,
      [
        [hem + 0.014, w + 0.003, d + 0.004],
        [hem + 0.049, w - 0.003, d - 0.003],
      ],
      full ? top : gold,
      32,
    );
    if (full) {
      f.loft(
        spine,
        [
          [0.638, 0.348, 0.279],
          [0.62, 0.437, 0.357],
          [0.689, 0.408, 0.338],
          [0.835, 0.327, 0.263, 0.014],
          [0.935, 0.299, 0.302, 0.037],
        ],
        tint(color, 0.28),
        32,
      );
      f.loft(
        spine,
        [
          [0.622, 0.442, 0.362],
          [0.648, 0.433, 0.357],
        ],
        gold,
        32,
      );
    }
    if (narrow) {
      const sash = new T.Color("#30b597");
      f.loft(
        spine,
        [
          [0.914, 0.313, 0.307, 0.036],
          [0.987, 0.301, 0.341, 0.047],
          [0.998, 0.269, 0.321, 0.046],
        ],
        sash,
        32,
      );
      for (const s of [-1, 1])
        f.loft(
          spine,
          [
            [0.601 + s * 0.055, 0.042, 0.018, 0.243, -0.14 + s * 0.068],
            [0.878, 0.04, 0.016, 0.277, -0.131 + s * 0.035],
            [0.97, 0.035, 0.015, 0.36, -0.119],
          ],
          s > 0 ? sash : gold,
          10,
        );
    }
  }
  f.sections.skirt = { start, end: f.count };
}
