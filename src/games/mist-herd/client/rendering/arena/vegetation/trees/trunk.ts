import * as T from "three";

// A single continuous trunk. The lowest rings spread into tapered buttress roots.
export function trunk(
  height: number,
  bark: number,
  birch: boolean,
  variant: number,
  far: boolean,
) {
  const rings = far
    ? [-0.17, 0.7, height]
    : [-0.17, 0.08, 0.38, 0.83, 1.56, 2.54, 3.68, height];
  const sides = far ? 7 : 12;
  const positions: number[] = [],
    colors: number[] = [],
    index: number[] = [];
  const base = new T.Color(bark),
    mark = new T.Color(0x655454);
  for (const [i, y] of rings.entries()) {
    const t = Math.max(0, y) / height;
    const dx = 0.16 * Math.sin(t * 5 + variant) * Math.sin(t * Math.PI);
    const dz = 0.13 * Math.sin(t * 4.6) * Math.sin(variant + 1);
    for (let j = 0; j < sides; j++) {
      const a = (j * 2 * Math.PI) / sides;
      const fold = 0.5 + 0.5 * Math.cos(5 * a + 0.41 * variant);
      const flare = (0.09 + 0.46 * fold) * Math.exp(-Math.max(0, y) * 2.6);
      const radius =
        T.MathUtils.lerp(birch ? 0.49 : 0.59, 0.29, t) +
        flare +
        0.027 * Math.sin(3 * a + variant + t * 2);
      positions.push(dx + radius * Math.cos(a), y, dz + radius * Math.sin(a));
      const shade =
        0.72 +
        0.34 * T.MathUtils.smoothstep(y, -0.12, 1.4) +
        0.085 * Math.sin(4 * a + 0.92 * variant + t);
      base.clone().multiplyScalar(shade).toArray(colors, colors.length);
      const next = (j + 1) % sides,
        v = i * sides + j,
        w = i * sides + next;
      if (i) index.push(v - sides, v, w, w, w - sides, v - sides);
    }
  }
  const mesh = new T.BufferGeometry();
  mesh.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  mesh.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  mesh.setIndex(index);
  mesh.computeVertexNormals();
  // Short lenticels follow the trunk instead of wrapping all the way round.
  if (birch && !far) {
    const p = mesh.attributes.position;
    for (let i = 2; i < rings.length - 1; i++) {
      for (let j = 0; j < sides; j += 2) {
        const left = i * sides + ((j + i) % sides),
          right = i * sides + ((j + i + 1) % sides);
        const t = 0.24 + 0.51 * (0.5 + 0.5 * Math.sin(5 * j + 7 * i));
        const along = (id: number) =>
          new T.Vector3()
            .fromBufferAttribute(p, id)
            .lerp(new T.Vector3().fromBufferAttribute(p, id + sides), t);
        const a = along(left),
          b = along(right);
        const n = new T.Vector3()
          .fromBufferAttribute(mesh.attributes.normal, left)
          .multiplyScalar(0.013);
        const mid = a.clone().lerp(b, 0.45).add(n);
        const start = positions.length / 3;
        for (const pt of [
          a.add(n),
          mid.clone().setY(mid.y + 0.037),
          b.add(n),
          mid.clone().setY(mid.y - 0.027),
        ]) {
          pt.toArray(positions, positions.length);
          mark.toArray(colors, colors.length);
        }
        index.push(start, start + 1, start + 2, start, start + 2, start + 3);
      }
    }
    mesh.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    mesh.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    mesh.setIndex(index);
    mesh.computeVertexNormals();
  }
  return mesh.toNonIndexed();
}
