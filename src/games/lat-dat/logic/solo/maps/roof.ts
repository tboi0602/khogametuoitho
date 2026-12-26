import type { Vec } from "../../math";

/**
 * Shared convex-hull vertices for pitched hut roofs (used by both Rapier physics and Three.js rendering)
 * so characters stand directly on the sloping thatched roof instead of sinking through it.
 */
export function roofVertices([w, h, d]: Vec): Vec[] {
  const hw = w / 2,
    hh = h / 2,
    hd = d / 2;
  const peak = hh + 1.38;
  return [
    [-hw, -hh, -hd],
    [hw, -hh, -hd],
    [hw, -hh, hd],
    [-hw, -hh, hd],
    [-hw * 1.04, hh, -hd * 1.04],
    [hw * 1.04, hh, -hd * 1.04],
    [hw * 1.04, hh, hd * 1.04],
    [-hw * 1.04, hh, hd * 1.04],
    [0, peak, 0],
  ];
}

/**
 * Shared convex-hull vertices for island boulders so Rapier colliders match the visual faceted rock 1:1.
 */
export function rockVertices([w, h, d]: Vec): Vec[] {
  const rx = w * 0.52,
    ry = h * 0.52,
    rz = d * 0.52;
  const verts: Vec[] = [
    [0, ry, 0],
    [0, -ry, 0],
  ];
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const midR = i % 2 === 0 ? 1.0 : 0.88;
    verts.push(
      [Math.sin(a) * rx * midR, ry * 0.36, Math.cos(a) * rz * midR],
      [Math.sin(a + Math.PI / 6) * rx * 0.96, -ry * 0.32, Math.cos(a + Math.PI / 6) * rz * 0.96],
    );
  }
  return verts;
}
