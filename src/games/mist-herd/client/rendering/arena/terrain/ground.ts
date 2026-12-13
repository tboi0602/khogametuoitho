import * as T from "three";
// Keep half-metre cells along water and the path. Dry 2 m blocks are planar.
export function compactGround(bed: T.PlaneGeometry, depth: number[]) {
  const index: number[] = [],
    stride = bed.parameters.widthSegments + 1;
  for (let row = 0; row < stride - 1; row += 4)
    for (let col = 0; col < stride - 1; col += 4) {
      const base = row * stride + col;
      let detail = Math.abs(col - (stride - 1) / 2) <= 12;
      for (let z = 0; !detail && z <= 4; z++)
        for (let x = 0; x <= 4; x++)
          if (depth[base + z * stride + x]) detail = true;
      const step = detail ? 1 : 4;
      for (let z = 0; z < 4; z += step)
        for (let x = 0; x < 4; x += step) {
          const a = base + z * stride + x,
            b = a + step * stride;
          index.push(a, b, a + step, b, b + step, a + step);
        }
    }
  bed.setIndex(index);
  bed.computeVertexNormals();
}
