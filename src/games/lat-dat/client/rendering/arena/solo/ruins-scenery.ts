import * as T from "three";
import type { Arena } from "../../../../logic/solo/maps/arena";
import type { Shapes } from "../../solid-shapes";
import { SCENERY as c } from "../palette";

const WARM_STONE = "#ddd2bc";
const STONE_SHADE = "#b9a88c";
const BANNER_RED = "#c54630";
const BANNER_TRIM = "#e6b44c";
const WOOD_POLE = "#7d5434";

function stoneArch(s: Shapes, x: number, y: number, z: number, span: number, height: number, yaw = 0) {
  const cos = Math.cos(yaw),
    sin = Math.sin(yaw);
  const at = (lx: number, ly: number, lz: number): [number, number, number] => [
    x + lx * cos + lz * sin,
    y + ly,
    z - lx * sin + lz * cos,
  ];
  const half = span / 2;
  for (const side of [-1, 1]) {
    s.box(WARM_STONE, 0.9, height, 0.95, ...at(side * half, height / 2, 0), yaw);
    s.box(c.stoneTrim, 1.15, 0.25, 1.15, ...at(side * half, 0.125, 0), yaw);
    s.box(c.stoneTrim, 1.15, 0.28, 1.15, ...at(side * half, height - 0.14, 0), yaw);
  }
  // Stepped arch lintel & keystone overhead (high clearance so players pass cleanly below).
  s.box(WARM_STONE, span + 1.1, 0.72, 1.0, ...at(0, height + 0.36, 0), yaw);
  s.box(c.stoneTrim, span + 1.35, 0.24, 1.18, ...at(0, height + 0.82, 0), yaw);
  s.box(STONE_SHADE, 0.85, 0.96, 1.12, ...at(0, height + 0.45, 0), yaw);
}

function templeTree(stone: Shapes, leaves: Shapes, x: number, y: number, z: number, scale = 1) {
  stone.add(new T.CylinderGeometry(0.24 * scale, 0.38 * scale, 2.2 * scale, 7), c.bark, x, y + 1.1 * scale, z);
  const puffs: [number, number, number, number, number][] = [
    [0, 2.7, 0, 1.35, 0],
    [-0.95, 2.2, 0.55, 0.95, 1],
    [0.9, 2.25, -0.45, 0.95, 2],
    [0.15, 3.45, 0.2, 0.9, 2],
    [-0.4, 2.35, -0.8, 0.82, 1],
  ];
  for (const [dx, dy, dz, r, ci] of puffs) {
    leaves.add(
      new T.DodecahedronGeometry(r * scale, 1).scale(1.06, 0.88, 1.06),
      c.leaves[ci],
      x + dx * scale,
      y + dy * scale,
      z + dz * scale,
    );
  }
}

function redBannerPole(stone: Shapes, leaves: Shapes, x: number, y: number, z: number, height: number, dir = 1) {
  stone.add(new T.CylinderGeometry(0.08, 0.11, height, 6), WOOD_POLE, x, y + height / 2, z);
  stone.add(new T.OctahedronGeometry(0.22), BANNER_TRIM, x, y + height + 0.12, z);
  leaves.box(BANNER_RED, 2.2, 0.95, 0.08, x + dir * 1.12, y + height - 0.65, z, 0.08 * dir);
  leaves.box(BANNER_RED, 0.7, 0.55, 0.08, x + dir * 2.4, y + height - 0.72, z, 0.12 * dir);
}

function buntingLine(leaves: Shapes, a: [number, number, number], b: [number, number, number], count = 6) {
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const sag = Math.sin(t * Math.PI) * 0.65;
    const px = a[0] + (b[0] - a[0]) * t;
    const py = a[1] + (b[1] - a[1]) * t - sag;
    const pz = a[2] + (b[2] - a[2]) * t;
    const yaw = Math.atan2(b[0] - a[0], b[2] - a[2]);
    leaves.add(
      new T.ConeGeometry(0.32, 0.68, 3).rotateX(Math.PI),
      i % 2 === 0 ? BANNER_RED : BANNER_TRIM,
      px,
      py,
      pz,
      yaw,
    );
  }
}

function floatingIslet(stone: Shapes, leaves: Shapes, x: number, y: number, z: number, scale: number, withFlag = false) {
  stone.add(new T.CylinderGeometry(1.7 * scale, 0.45 * scale, 3.2 * scale, 7), c.cliff, x, y - 1.5 * scale, z);
  stone.add(new T.CylinderGeometry(1.8 * scale, 1.65 * scale, 0.45 * scale, 7), c.lawn, x, y + 0.18 * scale, z);
  stone.add(new T.CylinderGeometry(1.4 * scale, 1.5 * scale, 0.3 * scale, 7), WARM_STONE, x, y + 0.45 * scale, z);
  // Hanging roots beneath the floating islet.
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1;
    stone.add(
      new T.ConeGeometry(0.09 * scale, 1.9 * scale, 5).rotateX(Math.PI),
      c.bark,
      x + Math.cos(a) * 0.55 * scale,
      y - 3.6 * scale,
      z + Math.sin(a) * 0.55 * scale,
    );
  }
  if (withFlag) redBannerPole(stone, leaves, x, y + 0.55 * scale, z, 3.6 * scale, 1);
}

export function ruinsScenery(stone: Shapes, leaves: Shapes, arena: Arena) {
  // Derive horizontal scale factor from pieces[0] (13 base units wide).
  const factor = arena.pieces[0].size[0] / 13;

  // Render every solid floor prop from the single-source-of-truth `arena.props` list (matched to Rapier colliders).
  for (const p of arena.props) {
    if (p.kind === "stone-arch") stoneArch(stone, p.at[0], p.at[1], p.at[2], p.span, p.height, p.yaw);
    else if (p.kind === "temple-tree") templeTree(stone, leaves, p.at[0], p.at[1], p.at[2], p.scale);
    else if (p.kind === "banner-pole") redBannerPole(stone, leaves, p.at[0], p.at[1], p.at[2], p.height, p.dir);
  }

  for (const side of [-1, 1]) {
    const sx = (v: number) => v * side * factor;
    const sz = (v: number) => v * side * factor;

    // Decorative stone arch ribs underneath each stone bridge.
    stone.box(STONE_SHADE, 2.5 * factor, 1.3, 1.8 * factor, sx(7.85), -2.4, sz(-3.8));
    stone.add(
      new T.CylinderGeometry(0.75 * factor, 0.75 * factor, 2.2 * factor, 10).rotateX(Math.PI / 2),
      c.cliffDeep,
      sx(7.85),
      -3.1,
      sz(-3.8),
    );

    // Overhead triangular bunting lines stretched between high temple poles.
    buntingLine(leaves, [sx(7.5), 10.2, sz(9.0)], [sx(3.6), 7.6, sz(6.2)], 7);

    // Distant floating satellite rock islets hovering outside the main courtyard.
    floatingIslet(stone, leaves, sx(18.5), 2.5, sz(5.5), 1.5, true);
    floatingIslet(stone, leaves, sx(16.8), -1.8, sz(-9.2), 1.15, false);
    floatingIslet(stone, leaves, sx(-9.6), 3.2, sz(15.2), 1.25, false);
  }
}
