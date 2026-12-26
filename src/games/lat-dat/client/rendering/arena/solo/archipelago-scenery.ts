import * as T from "three";
import type { Arena } from "../../../../logic/solo/maps/arena";
import type { Shapes } from "../../solid-shapes";
import { SCENERY as c } from "../palette";

const PATH_SAND = "#e9cfa0";
const PATH_EDGE = "#d8ba84";
const PINE_TIERS = ["#2e6a4a", "#3f8356", "#589f5c", "#74b663"] as const;
const PALM_LEAF = "#539b48";
const PALM_TIP = "#72b858";
const FLAG_RED = "#c94030";

function pineTree(stone: Shapes, leaves: Shapes, x: number, y: number, z: number, scale = 1) {
  stone.add(new T.CylinderGeometry(0.18 * scale, 0.3 * scale, 1.7 * scale, 6), c.bark, x, y + 0.85 * scale, z);
  for (let i = 0; i < 4; i++) {
    const r = (1.55 - i * 0.28) * scale;
    const h = (1.65 - i * 0.16) * scale;
    leaves.add(new T.ConeGeometry(r, h, 7), PINE_TIERS[i], x, y + (1.8 + i * 0.92) * scale, z);
  }
}

function palmTree(stone: Shapes, leaves: Shapes, x: number, y: number, z: number, yaw = 0, scale = 1) {
  const cos = Math.cos(yaw),
    sin = Math.sin(yaw);
  const segs = 5;
  let cx = x,
    cy = y,
    cz = z;
  for (let i = 0; i < segs; i++) {
    const lean = 0.26 * (i + 1) * scale;
    const nx = x + cos * lean * 0.65;
    const nz = z - sin * lean * 0.65;
    const ny = y + (i + 0.5) * 0.88 * scale;
    stone.add(
      new T.CylinderGeometry((0.2 - i * 0.018) * scale, (0.24 - i * 0.018) * scale, 0.96 * scale, 6),
      i % 2 ? c.bark : c.woodDark,
      nx,
      ny,
      nz,
    );
    cx = nx;
    cy = y + (i + 1) * 0.88 * scale;
    cz = nz;
  }
  // Coconuts nestled under the palm crown.
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1;
    leaves.add(
      new T.DodecahedronGeometry(0.18 * scale),
      c.bark,
      cx + Math.cos(a) * 0.24 * scale,
      cy - 0.18 * scale,
      cz + Math.sin(a) * 0.24 * scale,
    );
  }
  // Six radiating arching tropical palm fronds.
  for (let i = 0; i < 6; i++) {
    const a = yaw + (i * Math.PI) / 3;
    const fx = cx + Math.sin(a) * 1.15 * scale;
    const fz = cz + Math.cos(a) * 1.15 * scale;
    leaves.add(
      new T.BoxGeometry(0.46 * scale, 0.1 * scale, 2.25 * scale).rotateX(0.32),
      i % 2 ? PALM_LEAF : PALM_TIP,
      fx,
      cy + 0.08 * scale,
      fz,
      a,
    );
  }
}

function sandPath(stone: Shapes, x: number, z: number, w: number, d: number, yaw = 0) {
  stone.box(PATH_EDGE, w + 0.28, 0.025, d + 0.28, x, 0.012, z, yaw);
  stone.box(PATH_SAND, w, 0.032, d, x, 0.018, z, yaw);
}

function skySpire(stone: Shapes, leaves: Shapes, x: number, y: number, z: number, scale: number) {
  stone.add(new T.CylinderGeometry(1.4 * scale, 2.6 * scale, 4.8 * scale, 7), c.cliff, x, y + 1.2 * scale, z);
  stone.add(new T.CylinderGeometry(2.5 * scale, 0.55 * scale, 5.2 * scale, 7), c.cliffDeep, x, y - 3.6 * scale, z);
  stone.add(new T.CylinderGeometry(1.55 * scale, 1.45 * scale, 0.55 * scale, 7), c.lawn, x, y + 3.8 * scale, z);
  // Red explorer flag on the distant spire summit.
  stone.add(new T.CylinderGeometry(0.08, 0.1, 3.2 * scale, 6), c.bark, x, y + 5.4 * scale, z);
  leaves.box(FLAG_RED, 1.8 * scale, 0.9 * scale, 0.08, x + 0.9 * scale, y + 6.5 * scale, z);
}

export function archipelagoScenery(stone: Shapes, leaves: Shapes, arena: Arena) {
  const factor = arena.pieces[0].size[0] / 16;

  // Dangling gnarled tree roots underneath every grass island.
  for (const p of arena.pieces) {
    if (p.kind !== "grass" || p.at[1] >= 0) continue;
    const [x, y, z] = p.at,
      [w, h, d] = p.size;
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + 0.4;
      stone.add(
        new T.ConeGeometry(0.18, 3.2 + (i % 3) * 1.1, 5).rotateX(Math.PI),
        c.bark,
        x + Math.sin(a) * w * 0.28,
        y - h / 2 - 5.2,
        z + Math.cos(a) * d * 0.28,
      );
    }
  }

  // Central sandy hub ring + 4 cardinal sandy paths leading straight onto the 4 rope bridges.
  stone.add(new T.CylinderGeometry(3.4, 3.6, 0.036, 16), PATH_SAND, 0, 0.018, 0);
  for (let i = 0; i < 4; i++) {
    const yaw = (i * Math.PI) / 2;
    const rot = (lx: number, lz: number): [number, number] => [
      lx * Math.cos(yaw) + lz * Math.sin(yaw),
      lz * Math.cos(yaw) - lx * Math.sin(yaw),
    ];

    // Central island path from center hub to bridge landing.
    const [cx, cz] = rot(0, 4.4 * factor);
    sandPath(stone, cx, cz, 2.3, 6.4 * factor, yaw);

    // Outer island sandy trail from bridge entrance curving across the island toward the hut & edge.
    const [ox1, oz1] = rot(0, 16.4 * factor);
    sandPath(stone, ox1, oz1, 2.2, 4.4 * factor, yaw);
    const [ox2, oz2] = rot(1.2 * factor, 18.2 * factor);
    sandPath(stone, ox2, oz2, 2.1, 3.8 * factor, yaw + 0.65);

    // Distant iconic floating rock spires with grassy caps & red flags in the outer sky.
    const [spX, spZ] = rot(16 * factor, 28 * factor);
    skySpire(stone, leaves, spX, 4.5, spZ, 1.85);
  }

  // Render every pine & palm tree from the single-source-of-truth `arena.props` list (matched to Rapier colliders).
  for (const p of arena.props) {
    if (p.kind === "pine-tree") pineTree(stone, leaves, p.at[0], p.at[1], p.at[2], p.scale);
    else if (p.kind === "palm-tree") palmTree(stone, leaves, p.at[0], p.at[1], p.at[2], p.yaw, p.scale);
  }
}
