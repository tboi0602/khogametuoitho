import * as T from "three";

// u runs left to right, v runs from hem to collar. Custom UVs let the
// photographer's original pixels follow a curved surface without a flat sprite.
export function surfaceGrid(
  columns: number,
  rows: number,
  sample: (u: number, v: number, i: number, j: number) => [number, number, number, number?, number?],
) {
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= columns; i++) {
      const u = i / columns,
        v = j / rows;
      const [x, y, z, s = u, t = v] = sample(u, v, i, j);
      positions.push(x, y, z);
      uv.push(s, t);
      if (i === columns || j === rows) continue;
      const a = j * (columns + 1) + i,
        b = a + columns + 1;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
