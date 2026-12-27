import * as T from "three";
import { sandstoneRings } from "../../../../logic/solo/maps/quarry-ridges";
import type { Piece } from "../../../../logic/solo/maps/arena";
import type { Vec } from "../../../../logic/math";
import { localPoint } from "../../../../logic/solo/maps/ascent";
import type { Shapes } from "../../solid-shapes";

// Strata follow the hull faces, so a seam never adds a lip to a climb.
export function sandstone(s: Shapes, p: Piece) {
  const [base, foot, shoulder, top] = sandstoneRings(p.size);
  const [w, h, d] = p.size;
  const moss = w > 2 && (p.at[1] < 1.6 || w > 6);
  const flecks = Math.abs(Math.floor(13 * p.at[0] + 19 * p.at[2]));
  function seam(t: number) {
    return foot.map(([x, y, z], i): Vec => {
      const end = shoulder[i];
      const k = t + 0.045 * Math.sin(i * 0.86 + flecks);
      return [x + (end[0] - x) * k, y + (end[1] - y) * k, z + (end[2] - z) * k];
    });
  }
  function strip(a: Vec[], b: Vec[], color: string) {
    const vertices: number[] = [];
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      vertices.push(...a[i], ...b[i], ...b[j], ...a[i], ...b[j], ...a[j]);
    }
    const geom = new T.BufferGeometry();
    geom.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    geom.computeVertexNormals();
    s.add(geom, color, ...p.at, p.yaw);
  }
  const cap = (ring: Vec[], color: string, up: boolean) => {
    const geom = new T.BufferGeometry();
    geom.setAttribute("position", new T.Float32BufferAttribute(ring.flat(), 3));
    const index: number[] = [];
    for (let i = 1; i < ring.length - 1; i++) index.push(...(up ? [0, i + 1, i] : [0, i, i + 1]));
    geom.setIndex(index);
    geom.computeVertexNormals();
    s.add(geom, color, ...p.at, p.yaw);
  };
  cap(base, "#75423c", false);
  strip(base, foot, "#8d4940");
  const low = seam(0.32),
    vein = seam(0.43),
    high = seam(0.87);
  strip(foot, low, flecks % 2 ? "#ae5945" : "#b3614f");
  strip(low, vein, "#ed9a5d");
  strip(vein, high, flecks % 2 ? "#da784c" : "#cc6743");
  strip(high, shoulder, moss ? "#a6b048" : "#ef965f");
  strip(shoulder, top, moss ? "#b8d352" : "#ffbe72");
  cap(top, moss ? "#cbde6a" : "#ffc780", true);

  // Small tufts sit at the edges, leaving the landing areas readable.
  for (let i = 0; i < (moss ? 6 : 2); i++) {
    const t = (i + 0.5) / 6 - 0.5;
    const at = localPoint(
      p.at,
      p.yaw,
      t * w * 0.66,
      h / 2,
      (i % 2 ? 1 : -1) * d * (0.29 + 0.035 * Math.cos(i + flecks)),
    );
    for (const side of [-1, 0, 1]) {
      const blade = new T.IcosahedronGeometry(1, 0)
        .scale(0.093, 0.19 + Math.cos(i * 4 + side) * 0.052, 0.081)
        .rotateZ(side * 0.81)
        .translate(-side * 0.105, 0.073, 0);
      s.add(blade, ["#669441", "#8db742", "#477c48"][side + 1], ...at, i + flecks);
    }
    if (i % 3 === 1) s.add(new T.IcosahedronGeometry(0.086), "#fff0a5", at[0], at[1] + 0.27, at[2]);
  }
}
