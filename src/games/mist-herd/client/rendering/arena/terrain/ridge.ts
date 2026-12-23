import * as T from "three";
import type { MapId } from "../../../../logic/maps";
import { seeded } from "../chunks";

// Closed perimeter strips share every edge, including the seam at the corners.
// The first and last courses extend below ground so there are no hanging caps.
export function ridge(map: MapId, distant: boolean) {
  const rand = seeded(distant ? 413 : 817);
  const snow = map === "snow",
    coast = map === "cove",
    wetland = map === "mangrove";
  const base = new T.Color(
    distant
      ? 0x74879e
      : coast
        ? 0x669588
        : wetland
          ? 0x5c726c
          : map === "glow"
            ? 0x605876
            : 0x827975,
  );
  const cover = new T.Color(
    snow
      ? 0xf0f7ff
      : map === "glow"
        ? 0x357a77
        : coast
          ? 0x5eae52
          : wetland
            ? 0x4b8751
            : 0x899447,
  );
  const steps = distant ? 144 : 256;
  const profile = distant
    ? [
        [59, -1],
        [64, 0.54],
        [72, 1],
        [86, -1],
      ]
    : [
        [44, -1],
        [45, 0.23],
        [48, 0.52],
        [49, 0.68],
        [53, 0.93],
        [55, 1],
        [61, -1],
      ];
  const vertices: T.Vector3[][] = [];
  for (let i = 0; i < steps; i++) {
    const a = (i * Math.PI * 2) / steps;
    const peak =
      0.5 +
      0.22 * Math.sin(13 * a) +
      0.15 * Math.cos(25 * a) +
      0.13 * Math.cos(7 * a + 1);
    const height = distant
      ? 10 + peak * 16 + rand() * 6
      : (coast ? 0.62 : wetland ? 0.72 : 1) * (4 + peak * 10 + rand() * 2);
    const bend = 1.35 * Math.sin(19 * a) + rand() * 0.9;
    vertices.push(
      profile.map(([radius, rise], j) => {
        const theta = a + ((rand() - 0.5) * 2.4) / steps;
        const x = Math.cos(theta),
          z = Math.sin(theta);
        const distance =
          (radius + bend + (rand() - 0.5) * 1.15) /
          Math.max(Math.abs(x), Math.abs(z));
        const y =
          rise < 0 ? -3 : height * rise + (rand() - 0.5) * (j === 1 ? 1 : 1.65);
        return new T.Vector3(x * distance, y, z * distance);
      }),
    );
  }
  const pos: number[] = [],
    colors: number[] = [];
  function triangle(a: T.Vector3, b: T.Vector3, c: T.Vector3) {
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    const shade = 0.85 + 0.26 * rand();
    for (const v of [a, b, c]) {
      v.toArray(pos, pos.length);
      const top =
        T.MathUtils.smoothstep(n.y, 0.5, 0.92) *
        T.MathUtils.smoothstep(v.y, 1.7, 6.4);
      base
        .clone()
        .lerp(cover, top * (distant ? 0.13 : snow ? 0.96 : 0.65))
        .multiplyScalar(
          shade * (0.72 + 0.34 * T.MathUtils.smoothstep(v.y, 0, 9)),
        )
        .toArray(colors, colors.length);
    }
  }
  for (let i = 0; i < steps; i++) {
    const l = vertices[i],
      r = vertices[(i + 1) % steps];
    for (let j = 1; j < profile.length; j++) {
      triangle(l[j - 1], r[j - 1], l[j]);
      triangle(l[j], r[j - 1], r[j]);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}
