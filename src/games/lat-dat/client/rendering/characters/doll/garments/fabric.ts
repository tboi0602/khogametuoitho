import * as T from "three";
import type { BodyBuild } from "../../../../../logic/look";
import { fitWaist } from "./waist-fit";
import { PART_INDEX, PARTS, type PartName } from "../../../../../logic/ragdoll/anatomy";

// Visual joints follow the physics bones in the order bound in body.ts.
const garmentIndex = {
  ...PART_INDEX, shoeL: PARTS.length, shoeR: PARTS.length + 1,
  hemL: PARTS.length + 2, hemR: PARTS.length + 3,
};

// Cross-sections in the doll's bind space, from the bottom hem to the collar.
// The last two coordinates let the garment follow the round tummy and the toes.
export type Row = [y: number, width: number, depth: number, z?: number, x?: number];
export type Seam = keyof typeof garmentIndex | ((height: number) => [PartName, PartName, number]);
export function torso(y: number): [PartName, PartName, number] {
  return ["pelvis", "chest", T.MathUtils.smoothstep(y, 0.97, 1.28)];
}

/** Same pelvis-to-chest bend as `torso`, anchored to the pelvis without shirt-hem sway. */
export function spine(y: number): [PartName, PartName, number] {
  return torso(y);
}

/**
 * Subdivide sparse vertical segments across the spine bend zone (0.94..1.34)
 * so layered torso garments (shirts, armor, coats, capes) curve along the same
 * arc instead of cutting chords into inner layers when leaning or twisting.
 */
function subdivideRow<T extends Row>(rows: T[]): T[] {
  if (rows.length < 2) return rows;
  const out: T[] = [rows[0]];
  for (let r = 1; r < rows.length; r++) {
    const a = rows[r - 1],
      b = rows[r];
    const yMin = Math.min(a[0], b[0]),
      yMax = Math.max(a[0], b[0]);
    const span = yMax - yMin;
    if (yMax > 0.94 && yMin < 1.34 && span > 0.055) {
      const steps = Math.ceil(span / 0.045);
      const len = Math.max(a.length, b.length);
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        const mid: number[] = [];
        for (let k = 0; k < len; k++) {
          const va = a[k] ?? 0,
            vb = b[k] ?? 0;
          mid.push(va + (vb - va) * t);
        }
        out.push(mid as unknown as T);
      }
    }
    out.push(b);
  }
  return out;
}

export type Section = { start: number; end: number };

export function fabric(build: BodyBuild = "male") {
  const sections: { cape?: Section; skirt?: Section } = {};
  const pos: number[] = [],
    colors: number[] = [],
    bones: number[] = [],
    weights: number[] = [],
    triangles: number[] = [];
  function point(x: number, y: number, z: number, paint: T.Color, seam: Seam) {
    const [parent, child, t] = typeof seam === "string" ? ([seam, seam, 0] as const) : seam(y);
    if (parent === "pelvis" || parent === "chest") [x, z] = fitWaist(x, y, z, build);
    if (seam === torso && t < 1) {
      // Preserve the chest weight, fading the independent panels together
      // across the centre line. The waistband stays fixed to the pelvis.
      const left = T.MathUtils.smoothstep(x, -0.14, 0.14);
      bones.push(garmentIndex.hemL, garmentIndex.chest, garmentIndex.hemR, 0);
      weights.push((1 - t) * left, t, (1 - t) * (1 - left), 0);
    } else {
      bones.push(garmentIndex[parent], garmentIndex[child], 0, 0);
      weights.push(1 - t, t, 0, 0);
    }
    pos.push(x, y, z);
    colors.push(paint.r, paint.g, paint.b);
    return pos.length / 3 - 1;
  }

  // A turned edge (extra, inset last row) gives cuffs and hems a visible underside.
  function loft(seam: Seam, rows: Row[], color: T.Color, segments = 20) {
    const dense = seam === torso || seam === spine ? subdivideRow(rows) : rows;
    const start = pos.length / 3;
    for (const [j, [y, w, d, z = 0, x = 0]] of dense.entries()) {
      for (let i = 0; i < segments; i++) {
        const a = (2 * Math.PI * i) / segments;
        point(x + Math.sin(a) * w, y, z + Math.cos(a) * d, color, seam);
        if (!j) continue;
        const prev = start + (j - 1) * segments;
        const l = prev + i,
          r = prev + ((i + 1) % segments);
        triangles.push(l, r, l + segments, r, r + segments, l + segments);
      }
    }
  }

  // Curved panels for straps, pockets and the raised front fastener.
  // Each row gives the centre height, half width and depth of the front.
  function panel(rows: Row[], color: T.Color) {
    const dense = subdivideRow(rows);
    const start = pos.length / 3;
    for (const [j, [y, w, depth, z = 0, x = 0]] of dense.entries()) {
      for (let i = 0; i <= 8; i++) {
        const u = (i - 4) / 4;
        point(x + u * w, y, z - depth * u * u, color, torso);
        if (!j || !i) continue;
        const k = start + j * 9 + i;
        triangles.push(k - 10, k - 9, k - 1, k - 1, k - 9, k);
      }
    }
  }

  // Wrap an open garment around the torso. Fold both front edges inwards
  // to give the lapels and split skirt a solid cross section.
  function wrap(rows: [y: number, width: number, depth: number, z: number, opening: number][], color: T.Color, fold = 0.034, lining?: T.Color) {
    const dense = subdivideRow(rows);
    const start = pos.length / 3;
    const segments = 32,
      stride = segments + 3;
    for (const [j, [y, w, d, z, gap]] of dense.entries()) {
      for (let i = -1; i <= segments + 1; i++) {
        const u = T.MathUtils.clamp(i / segments, 0, 1);
        const a = gap + u * (Math.PI * 2 - 2 * gap);
        const turn = i < 0 || i > segments ? fold : 0;
        point(Math.sin(a) * (w - turn), y, z + Math.cos(a) * (d - turn), color, torso);
        if (!j || i < 0) continue;
        const k = start + j * stride + i + 1;
        triangles.push(k - stride - 1, k - stride, k - 1, k - 1, k - stride, k);
      }
    }
    // Reverse winding for the inside of open coats. Keep the same panel
    // weights so the lower edge stays closed while running.
    if (lining) wrap([...rows].reverse(), lining, 0);
    return { start, end: pos.length / 3 };
  }

  function addVertex(
    x: number,
    y: number,
    z: number,
    paint: T.Color,
    b0: number,
    b1: number,
    b2: number,
    w0: number,
    w1: number,
    w2: number,
  ) {
    const id = pos.length / 3;
    pos.push(x, y, z);
    colors.push(paint.r, paint.g, paint.b);
    bones.push(b0, b1, b2, 0);
    weights.push(w0, w1, w2, 0);
    return id;
  }

  function addTriangle(a: number, b: number, c: number) {
    triangles.push(a, b, c);
  }

  function finish() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    g.setAttribute("skinIndex", new T.Uint16BufferAttribute(bones, 4));
    g.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
    g.setIndex(triangles);
    g.computeVertexNormals();
    return g;
  }
  return { get count() { return pos.length / 3; }, build, sections, point, loft, panel, wrap, addVertex, addTriangle, finish };
}
export type Fabric = ReturnType<typeof fabric>;
export function tint(c: T.Color, amount: number) {
  return c.clone().lerp(new T.Color(amount > 0 ? "#fffaf0" : "#231c32"), Math.abs(amount));
}
export const cream = new T.Color("#fff8e8");
