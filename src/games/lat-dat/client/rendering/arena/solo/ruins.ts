import * as T from "three";
import type { Piece } from "../../../../logic/solo/maps/arena";
import type { Shapes } from "../../solid-shapes";
import { SCENERY as c, INTERACTIVE as accent } from "../palette";

export function masonry(s: Shapes, { kind, at: [x, y, z], size: [w, h, d], yaw }: Piece) {
  const top = y + h / 2;
  if (kind === "pillar" && h > 2) {
    s.add(new T.CylinderGeometry(w * 0.48, w * 0.55, h, 10), c.stone, x, y, z);
    for (const j of [-1, 1]) {
      s.box(c.stoneTrim, w + 0.2, 0.24, d + 0.2, x, y + j * (h / 2 - 0.12), z);
      s.add(new T.CylinderGeometry(w * 0.56, w * 0.56, 0.09, 10), accent.beam, x, y + j * (h / 2 - 0.35), z);
    }
    return;
  }
  s.box(kind === "step" ? c.stoneDark : c.stone, w, h, d, x, y, z, yaw);
  s.box(c.stoneTrim, w + 0.025, 0.055, d + 0.015, x, top - 0.025, z, yaw);
  if (kind === "plaza") {
    const cols = Math.min(18, Math.round(w / 2)),
      rows = Math.min(18, Math.round(d / 2));
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        s.box(
          (i * 7 + j * 11) % 3 === 0 ? c.sand : c.stone,
          w / cols - 0.035,
          0.02,
          d / rows - 0.035,
          x - w / 2 + ((i + 0.5) * w) / cols,
          top + 0.004,
          z - d / 2 + ((j + 0.5) * d) / rows,
        );
      }
    if (w > 10) {
      for (const radius of [2.9, 3.18])
        s.add(new T.RingGeometry(radius, radius + 0.11, 48).rotateX(-Math.PI / 2), accent.beam, x, top + 0.018, z);
      for (let j = 0; j < 8; j++) {
        const a = (j * Math.PI) / 4;
        s.box(accent.beam, 0.4, 0.018, 0.4, x + 2.5 * Math.sin(a), top + 0.018, z + 2.5 * Math.cos(a), a + Math.PI / 4);
      }
    }
  } else if (kind === "stone") {
    for (let i = 1; i < h / 0.55; i++) s.box(c.stoneDark, w + 0.01, 0.035, d + 0.01, x, top - 0.55 * i, z, yaw);
  }
}
