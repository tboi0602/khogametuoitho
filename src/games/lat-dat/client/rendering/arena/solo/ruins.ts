import * as T from "three";
import type { Piece } from "../../../../logic/solo/maps/arena";
import type { Shapes } from "../../solid-shapes";
import { SCENERY as c, INTERACTIVE as accent } from "../palette";

const GOLD_RING = "#d8a846";
const GOLD_TRIM = "#e6be62";
const WARM_SAND = "#e9d5ab";
const WARM_STONE = "#ddd2bc";
const MOSS = "#789c54";

export function masonry(s: Shapes, { kind, at: [x, y, z], size: [w, h, d], yaw }: Piece) {
  const top = y + h / 2;
  if (kind === "pillar" && h > 2) {
    s.add(new T.CylinderGeometry(w * 0.46, w * 0.54, h, 10), WARM_STONE, x, y, z);
    for (const j of [-1, 1]) {
      s.box(c.stoneTrim, w + 0.24, 0.26, d + 0.24, x, y + j * (h / 2 - 0.13), z);
      s.add(new T.CylinderGeometry(w * 0.56, w * 0.56, 0.09, 10), accent.beam, x, y + j * (h / 2 - 0.36), z);
    }
    return;
  }

  s.box(kind === "step" ? c.stoneDark : WARM_STONE, w, h, d, x, y, z, yaw);
  s.box(c.stoneTrim, w + 0.03, 0.065, d + 0.02, x, top - 0.028, z, yaw);

  if (kind === "plaza") {
    const cols = Math.min(18, Math.max(2, Math.round(w / 2.4)));
    const rows = Math.min(18, Math.max(2, Math.round(d / 2.4)));
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        s.box(
          (i * 7 + j * 11) % 3 === 0 ? WARM_SAND : WARM_STONE,
          w / cols - 0.05,
          0.024,
          d / rows - 0.05,
          x - w / 2 + ((i + 0.5) * w) / cols,
          top + 0.005,
          z - d / 2 + ((j + 0.5) * d) / rows,
        );
      }
    }
    // Iconic central golden sun-ring inlay on the main courtyard plaza.
    if (Math.abs(x) < 1 && Math.abs(z) < 1 && w > 20 && d > 20) {
      for (const [inner, outer, color] of [
        [4.2, 4.75, GOLD_RING],
        [5.1, 5.65, GOLD_TRIM],
        [5.72, 6.0, accent.beam],
      ] as const) {
        s.add(new T.RingGeometry(inner, outer, 48).rotateX(-Math.PI / 2), color, x, top + 0.024, z);
      }
      for (let j = 0; j < 12; j++) {
        const a = (j * Math.PI) / 6;
        s.box(
          GOLD_RING,
          0.55,
          0.026,
          0.55,
          x + 4.92 * Math.sin(a),
          top + 0.026,
          z + 4.92 * Math.cos(a),
          a + Math.PI / 4,
        );
      }
    }
  } else if (kind === "stone") {
    for (let i = 1; i < h / 0.55; i++) {
      s.box(c.stoneDark, w + 0.015, 0.04, d + 0.015, x, top - 0.55 * i, z, yaw);
    }
    // Subtle moss trim along tall ruin terraces.
    if (h >= 2.5) {
      s.box(MOSS, w * 0.42, 0.16, 0.16, x - w * 0.24, top - 0.18, z + d / 2 + 0.03, yaw);
      s.box(MOSS, 0.16, 0.16, d * 0.36, x + w / 2 + 0.03, top - 0.22, z - d * 0.18, yaw);
    }
  }
}
