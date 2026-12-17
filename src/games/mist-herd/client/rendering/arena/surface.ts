import * as T from "three";

// Build coloured strips straight into the non-indexed format used by shapes.
export function surface() {
  const positions: number[] = [],
    colors: number[] = [];
  function vertex(p: T.Vector3, c: T.Color) {
    positions.push(p.x, p.y, p.z);
    colors.push(c.r, c.g, c.b);
  }
  function face(
    a: T.Vector3,
    b: T.Vector3,
    c: T.Vector3,
    base: T.Color,
    mid = base,
    tip = base,
  ) {
    vertex(a, base);
    vertex(b, mid);
    vertex(c, tip);
  }
  function band(
    lower: T.Vector3[],
    upper: T.Vector3[],
    base: T.Color,
    top = base,
  ) {
    for (let i = 0; i < lower.length; i++) {
      const j = (i + 1) % lower.length;
      face(lower[i], upper[i], lower[j], base, top, base);
      face(lower[j], upper[i], upper[j], base, top, top);
    }
  }
  function geometry() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }
  return { face, band, geometry };
}
