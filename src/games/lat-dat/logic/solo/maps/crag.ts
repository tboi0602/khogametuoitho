import type { Vec } from "../../math";

// Both Rapier and Three.js take the convex hull of the same uneven rock profile.
export function cragVertices([w, h, d]: Vec): Vec[] {
  const vertices: Vec[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const x = Math.sin(a) * w,
      z = Math.cos(a) * d;
    vertices.push(
      [x * 0.5, -h * 0.5, z * 0.5],
      [x * 0.42, h * (i % 3 === 0 ? 0.19 : 0.08), z * 0.43],
      [x * 0.19 + w * 0.08, h * 0.5, z * 0.16 - d * 0.08],
    );
  }
  return vertices;
}
