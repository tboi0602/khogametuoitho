import * as T from "three";
import type { Piece } from "../../../../logic/solo/maps/arena";
import { solidShapes, type Shapes } from "../../solid-shapes";
import { SCENERY as c, INTERACTIVE as a } from "../palette";

export function ropeBridge([width, h, d]: Piece["size"]) {
  const s = solidShapes();
  for (let i = 0; i < 18; i++) {
    const z = -d / 2 + ((i + 0.5) * d) / 18;
    s.box(i % 3 ? c.wood : c.woodDark, width, h, d / 18 - 0.025, 0, 0, z);
    for (const side of [-1, 1]) s.box(c.iron, 0.075, 0.02, 0.075, side * (width / 2 - 0.22), h / 2, z);
  }
  for (const side of [-1, 1]) {
    s.box(c.rope, 0.09, 0.12, d, side * (width / 2 - 0.2), -h / 2);
    for (const z of [0.24 - d / 2, d / 2 - 0.24]) s.box(c.bark, 0.11, 0.58, 0.11, side * (width / 2 - 0.08), 0.07, z);
  }
  return s.mesh();
}

export function island(s: Shapes, { kind, at: [x, y, z], size: [w, h, d], yaw }: Piece) {
  if (kind === "grass") {
    s.box(c.soil, w, h, d, x, y, z);
    s.box(c.lawnEdge, w + 0.06, 0.35, d + 0.06, x, y + h / 2 - 0.18, z);
    s.box(c.lawn, w, 0.08, d, x, y + h / 2 - 0.036, z);
    for (let i = 0; i < 36; i++) {
      const a = i * 2.4;
      for (const side of [-1, 1])
        s.add(
          new T.ConeGeometry(0.055, 0.2 + 0.06 * (i % 3), 4).rotateZ(side * 0.3),
          c.leaves[i % 3],
          x + w * 0.46 * Math.sin(a) + side * 0.06,
          y + h / 2 + 0.065,
          z + d * 0.46 * Math.cos(a),
        );
    }
  } else if (kind === "pad") {
    s.box(a.pad, w, h, d, x, y, z, yaw);
    for (const side of [-1, 1]) {
      const dx = 0.26 * side,
        dz = -0.14;
      s.box(
        a.brass,
        0.82,
        0.04,
        0.19,
        x + dx * Math.cos(yaw) + dz * Math.sin(yaw),
        y + h / 2,
        z - dx * Math.sin(yaw) + dz * Math.cos(yaw),
        yaw + side * 0.72,
      );
    }
  } else if (kind === "rock") {
    s.add(new T.DodecahedronGeometry(1).scale(w * 0.59, h * 0.62, d * 0.59), c.stoneDark, x, y, z, yaw);
  } else if (kind === "roof") {
    s.box(c.woodDark, w, h, d, x, y, z, yaw);
    s.add(new T.ConeGeometry(0.73, 1.3, 4).rotateY(Math.PI / 4).scale(w, 1, d), c.sand, x, y + 0.78, z, yaw);
  } else {
    const tall = w < 1 && d < 1;
    s.box(tall ? c.bark : c.wood, w, h, d, x, y, z, yaw);
    if (!tall) for (let j = 0; j < 7; j++) s.box(c.woodDark, w + 0.02, 0.04, d + 0.02, x, y - 1.12 + 0.34 * j, z, yaw);
  }
}
