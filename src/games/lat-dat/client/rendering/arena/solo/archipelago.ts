import * as T from "three";
import { ConvexGeometry } from "three/addons/geometries/ConvexGeometry.js";
import type { Piece } from "../../../../logic/solo/maps/arena";
import { rockVertices, roofVertices } from "../../../../logic/solo/maps/roof";
import { solidShapes, type Shapes } from "../../solid-shapes";
import { SCENERY as c, INTERACTIVE as a } from "../palette";

const THATCH_GOLD = "#e8c672";
const THATCH_SHADE = "#cca04e";

export function ropeBridge([width, h, d]: Piece["size"]) {
  const s = solidShapes();
  const planks = Math.min(24, Math.max(14, Math.round(d / 0.85)));
  for (let i = 0; i < planks; i++) {
    const z = -d / 2 + ((i + 0.5) * d) / planks;
    s.box(i % 3 ? c.wood : c.woodDark, width, h, d / planks - 0.04, 0, 0, z);
    for (const side of [-1, 1]) {
      s.box(c.iron, 0.08, 0.025, 0.08, side * (width / 2 - 0.2), h / 2 + 0.01, z);
    }
  }

  // Timber end posts + sagging braided side handrail ropes + vertical rope ties!
  const railH = 1.05;
  const segments = 10;
  for (const side of [-1, 1]) {
    const sx = side * (width / 2 - 0.1);
    // Support cable running beneath the planks.
    s.box(c.rope, 0.1, 0.12, d, sx - side * 0.1, -h / 2);
    // Four sturdy wooden end-posts with rope caps.
    for (const z of [0.28 - d / 2, d / 2 - 0.28]) {
      s.box(c.bark, 0.18, railH + 0.35, 0.18, sx, (railH - 0.1) / 2, z);
      s.box(c.rope, 0.22, 0.12, 0.22, sx, railH + 0.05, z);
    }
    // Sagging handrail rope segments between posts.
    for (let i = 0; i < segments; i++) {
      const t0 = i / segments;
      const t1 = (i + 1) / segments;
      const tm = (t0 + t1) / 2;
      const z0 = (t0 - 0.5) * (d - 0.56);
      const z1 = (t1 - 0.5) * (d - 0.56);
      const y0 = railH - Math.sin(t0 * Math.PI) * 0.36;
      const y1 = railH - Math.sin(t1 * Math.PI) * 0.36;
      const dz = z1 - z0;
      const dy = y1 - y0;
      const len = Math.hypot(dz, dy);
      const pitch = Math.atan2(dy, dz);
      s.add(new T.BoxGeometry(0.08, 0.08, len + 0.03).rotateX(-pitch), c.rope, sx, (y0 + y1) / 2, (z0 + z1) / 2);
      if (i > 0 && i % 2 === 0) {
        const dropH = y0;
        s.box(c.rope, 0.05, dropH, 0.05, sx, dropH / 2, z0);
      }
      // Mid-bridge decorative wooden guide post.
      if (Math.abs(tm - 0.5) < 0.06) {
        s.box(c.woodDark, 0.12, 0.72, 0.12, sx, 0.36, 0);
      }
    }
  }
  return s.mesh();
}

export function island(s: Shapes, { kind, at: [x, y, z], size: [w, h, d], yaw }: Piece) {
  if (kind === "grass") {
    s.box(c.soil, w, h, d, x, y, z);
    s.box(c.lawnEdge, w + 0.08, 0.38, d + 0.08, x, y + h / 2 - 0.19, z);
    s.box(c.lawn, w, 0.09, d, x, y + h / 2 - 0.04, z);
    for (let i = 0; i < 36; i++) {
      const a = i * 2.4;
      for (const side of [-1, 1]) {
        s.add(
          new T.ConeGeometry(0.065, 0.24 + 0.06 * (i % 3), 4).rotateZ(side * 0.28),
          c.leaves[i % 3],
          x + w * 0.46 * Math.sin(a) + side * 0.06,
          y + h / 2 + 0.08,
          z + d * 0.46 * Math.cos(a),
        );
      }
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
    // Share the exact convex-hull geometry used by Rapier so characters stand on top with zero clipping.
    const geom = new ConvexGeometry(rockVertices([w, h, d]).map((v) => new T.Vector3(...v)));
    s.add(geom, c.stoneDark, x, y, z, yaw);
  } else if (kind === "roof") {
    // Exact same pitched convex-hull geometry as Rapier's roof collider — zero sinking into thatched roofs!
    const geom = new ConvexGeometry(roofVertices([w, h, d]).map((v) => new T.Vector3(...v)));
    s.add(geom, (vy) => (vy < h / 2 - 0.02 ? c.woodDark : vy < h / 2 + 0.45 ? THATCH_SHADE : THATCH_GOLD), x, y, z, yaw);
  } else {
    // Tropical hut stilt posts & horizontally planked warm timber walls with window cutout accent.
    const tall = w < 1 && d < 1;
    s.box(tall ? c.bark : c.wood, w, h, d, x, y, z, yaw);
    if (!tall) {
      for (let j = 0; j < 7; j++) {
        s.box(c.woodDark, w + 0.03, 0.05, d + 0.03, x, y - 1.12 + 0.34 * j, z, yaw);
      }
      // Subtle dark shuttered window accent centered on each hut wall.
      const alongX = w > d;
      s.box(c.bark, alongX ? 0.95 : w + 0.08, 0.85, alongX ? d + 0.08 : 0.95, x, y + 0.2, z, yaw);
      s.box("#49382a", alongX ? 0.72 : w + 0.1, 0.62, alongX ? d + 0.1 : 0.72, x, y + 0.2, z, yaw);
    }
  }
}
