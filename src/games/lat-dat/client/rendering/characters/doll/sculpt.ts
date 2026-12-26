import * as T from "three";
import { HIP_X } from "../../../../logic/ragdoll/anatomy";
import { HEAD_CENTER, HEAD_R, HEAD_STRETCH } from "./proportions";

/**
 * The doll's body, sculpted as one piece: a signed distance field made of rounded primitives
 * (head, neck, chest, belly, limbs, mittens, shoes) merged with smooth unions, so shoulders,
 * armpits, waist and hips flow into each other like clay. The field is turned into a mesh with
 * surface nets. Everything is in standing space: metres from the feet, facing +Z.
 */

/** Body area a surface point belongs to; drives skin weights and exposed skin selection. */
export type Kind = "head" | "neck" | "chest" | "belly" | "upperArm" | "forearm" | "hand" | "thigh" | "shin" | "foot";
/** Which connected limb a point is on; arms and legs only blend into the torso near their joint. */
export type Group = "torso" | "armL" | "armR" | "legL" | "legR";

type Vec = [number, number, number];
type Prim = { kind: Kind; group: Group; d: (x: number, y: number, z: number) => number };

const HEAD_Y = 1.88;
const SHOULDER_X = 0.36, SHOULDER_Y = 1.6, ELBOW_Y = 1.29, WRIST_Y = 0.99;
const HIP_Y = 0.86, KNEE_Y = 0.43, ANKLE_Y = 0.1;

function capsule(a: Vec, b: Vec, r: number) {
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const len = bax * bax + bay * bay + baz * baz;
  return (x: number, y: number, z: number) => {
    const pax = x - a[0], pay = y - a[1], paz = z - a[2];
    const h = Math.max(0, Math.min(1, (pax * bax + pay * bay + paz * baz) / len));
    const dx = pax - bax * h, dy = pay - bay * h, dz = paz - baz * h;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - r;
  };
}

/** Approximate ellipsoid distance (exact on the surface, good enough nearby). */
function ellipsoid(c: Vec, r: Vec) {
  return (x: number, y: number, z: number) => {
    const px = (x - c[0]) / r[0], py = (y - c[1]) / r[1], pz = (z - c[2]) / r[2];
    const k0 = Math.sqrt(px * px + py * py + pz * pz);
    const qx = px / r[0], qy = py / r[1], qz = pz / r[2];
    const k1 = Math.sqrt(qx * qx + qy * qy + qz * qz);
    return k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -Math.min(...r);
  };
}

/** Smooth minimum: blends two shapes over distance `k` (0 = hard union). */
function smin(a: number, b: number, k: number) {
  if (k < 1e-4) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

const smooth = (e0: number, e1: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

function primitives(): Prim[] {
  const head: Vec = [HEAD_CENTER[0], HEAD_Y + HEAD_CENTER[1], HEAD_CENTER[2]];
  const list: Prim[] = [
    { kind: "head", group: "torso", d: ellipsoid(head, [HEAD_R, HEAD_R * HEAD_STRETCH, HEAD_R]) },
    { kind: "neck", group: "torso", d: capsule([0, 1.6, 0], [0, 1.74, 0], 0.085) },
    // Chest and a soft shoulder bar give round shoulders; the belly is a little pear-shaped.
    { kind: "chest", group: "torso", d: ellipsoid([0, 1.39, 0], [0.245, 0.27, 0.185]) },
    { kind: "chest", group: "torso", d: capsule([-0.2, 1.55, -0.01], [0.2, 1.55, -0.01], 0.105) },
    { kind: "belly", group: "torso", d: ellipsoid([0, 1.0, 0.0], [0.235, 0.21, 0.185]) },
  ];
  for (const [sign, arm, leg] of [[1, "armL", "legL"], [-1, "armR", "legR"]] as const) {
    const ax = sign * SHOULDER_X, lx = sign * HIP_X;
    list.push(
      { kind: "upperArm", group: arm, d: capsule([ax, SHOULDER_Y, 0], [ax, ELBOW_Y, 0], 0.086) },
      { kind: "forearm", group: arm, d: capsule([ax, ELBOW_Y, 0], [ax, WRIST_Y, 0], 0.079) },
      { kind: "hand", group: arm, d: ellipsoid([ax, 0.92, 0.008], [0.083, 0.108, 0.094]) },
      { kind: "hand", group: arm, d: ellipsoid([ax - sign * 0.032, 0.965, 0.07], [0.036, 0.05, 0.036]) },
      // Keep a grid cell free between the hidden hip and the mitten. Otherwise
      // surface nets can join them, pulling the hand into spikes as it moves.
      { kind: "thigh", group: leg, d: capsule([lx, HIP_Y, 0], [lx, KNEE_Y, 0], 0.083) },
      { kind: "shin", group: leg, d: capsule([lx, KNEE_Y, 0], [lx, ANKLE_Y, 0], 0.094) },
      { kind: "foot", group: leg, d: ellipsoid([lx, 0.072, 0.045], [0.105, 0.075, 0.165]) },
    );
  }
  return list;
}

const PRIMS = primitives();

/** Distance to the whole body at a point. */
export function bodyDistance(x: number, y: number, z: number) {
  const g: Record<Group, number> = { torso: Infinity, armL: Infinity, armR: Infinity, legL: Infinity, legR: Infinity };
  // Blend radius inside each group (soft torso, tighter limbs).
  for (const p of PRIMS) g[p.group] = smin(g[p.group], p.d(x, y, z), p.group === "torso" ? 0.1 : 0.035);
  // Arms merge into the torso only around the shoulder, legs only at the hips, so they don't web together.
  let d = g.torso;
  // Join the hips first. The hip smoothing radius must never blend a hand into a thigh.
  const hip = 0.09 * smooth(0.68, 0.88, y);
  d = smin(d, g.legL, hip);
  d = smin(d, g.legR, hip);
  const shoulder = 0.07 * smooth(1.4, 1.56, y);
  d = smin(d, g.armL, shoulder);
  d = smin(d, g.armR, shoulder);
  return d;
}

/** The primitive closest to a point: what part of the body it is. */
export function classify(x: number, y: number, z: number): { kind: Kind; group: Group } {
  let best = PRIMS[0], bestD = Infinity;
  for (const p of PRIMS) {
    const d = p.d(x, y, z);
    if (d < bestD) { bestD = d; best = p; }
  }
  return { kind: best.kind, group: best.group };
}

function gradient(x: number, y: number, z: number, out: T.Vector3) {
  const e = 0.002;
  return out.set(
    bodyDistance(x + e, y, z) - bodyDistance(x - e, y, z),
    bodyDistance(x, y + e, z) - bodyDistance(x, y - e, z),
    bodyDistance(x, y, z + e) - bodyDistance(x, y, z - e),
  ).normalize();
}

/** Point on the body surface at (x, y), on the front (+1) or back (−1). */
export function surfacePoint(x: number, y: number, side: 1 | -1) {
  let inside = 0, outside = 0.45;
  for (let i = 0; i < 24; i++) {
    const mid = (inside + outside) / 2;
    if (bodyDistance(x, y, side * mid) < 0) inside = mid; else outside = mid;
  }
  return new T.Vector3(x, y, side * inside);
}

/** Grid spacing of the mesh (metres). */
const CELL = 0.016;
const BOX = { min: [-0.52, -0.03, -0.31] as Vec, max: [0.52, 2.24, 0.33] as Vec };

export type Sculpt = {
  /** Unindexed triangles (3 vertices each), grouped for exposed skin selection. */
  positions: Float32Array;
  normals: Float32Array;
  /** Per vertex: what it is and which limb it is on (for skin weights). */
  kinds: Kind[];
  groups: Group[];
  /** Per vertex, constant over each face: 0 torso and head, 1 arm, 2 leg (for clothing). */
  faceGroups: Float32Array;
};

let cached: Sculpt | null = null;

/**
 * Meshes the field with surface nets: one vertex per grid cell the surface passes through,
 * one quad per grid edge it crosses. Normals come from the field gradient (smooth everywhere).
 * Built once per page and shared by every doll.
 */
export function sculptBody(): Sculpt {
  if (cached) return cached;
  const [x0, y0, z0] = BOX.min;
  const nx = Math.ceil((BOX.max[0] - x0) / CELL) + 1, ny = Math.ceil((BOX.max[1] - y0) / CELL) + 1, nz = Math.ceil((BOX.max[2] - z0) / CELL) + 1;
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const field = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    field[at(i, j, k)] = bodyDistance(x0 + i * CELL, y0 + j * CELL, z0 + k * CELL);
  }

  // One vertex per cell with a sign change, placed at the average edge crossing, then snapped to the surface.
  const cellVertex = new Int32Array(nx * ny * nz).fill(-1);
  const verts: number[] = [];
  const corner = new Float32Array(8);
  const g = new T.Vector3();
  const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const offset = (c: number) => [c & 1, (c >> 1) & 1, (c >> 2) & 1];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let inside = 0;
    for (let c = 0; c < 8; c++) {
      const [di, dj, dk] = offset(c);
      corner[c] = field[at(i + di, j + dj, k + dk)];
      if (corner[c] < 0) inside++;
    }
    if (inside === 0 || inside === 8) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of EDGES) {
      if ((corner[a] < 0) === (corner[b] < 0)) continue;
      const t = corner[a] / (corner[a] - corner[b]);
      const pa = offset(a), pb = offset(b);
      sx += pa[0] + (pb[0] - pa[0]) * t;
      sy += pa[1] + (pb[1] - pa[1]) * t;
      sz += pa[2] + (pb[2] - pa[2]) * t;
      n++;
    }
    let px = x0 + (i + sx / n) * CELL, py = y0 + (j + sy / n) * CELL, pz = z0 + (k + sz / n) * CELL;
    // One Newton step onto the true surface sharpens the shape.
    const d = bodyDistance(px, py, pz);
    gradient(px, py, pz, g);
    px -= g.x * d; py -= g.y * d; pz -= g.z * d;
    cellVertex[at(i, j, k)] = verts.length / 3;
    verts.push(px, py, pz);
  }

  // A quad around every grid edge whose ends differ in sign, joining the four cells sharing it.
  const tris: number[] = [];
  const quad = (a: number, b: number, c: number, d: number) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    tris.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const inside = field[at(i, j, k)] < 0;
    if (inside !== field[at(i + 1, j, k)] < 0) quad(cellVertex[at(i, j - 1, k - 1)], cellVertex[at(i, j, k - 1)], cellVertex[at(i, j, k)], cellVertex[at(i, j - 1, k)]);
    if (inside !== field[at(i, j + 1, k)] < 0) quad(cellVertex[at(i - 1, j, k - 1)], cellVertex[at(i, j, k - 1)], cellVertex[at(i, j, k)], cellVertex[at(i - 1, j, k)]);
    if (inside !== field[at(i, j, k + 1)] < 0) quad(cellVertex[at(i - 1, j - 1, k)], cellVertex[at(i, j - 1, k)], cellVertex[at(i, j, k)], cellVertex[at(i - 1, j, k)]);
  }

  const count = tris.length;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const kinds: Kind[] = new Array(count);
  const groups: Group[] = new Array(count);
  const faceGroups = new Float32Array(count);
  const groupCode = (g: Group) => (g === "torso" ? 0 : g === "armL" || g === "armR" ? 1 : 2);
  const vertexNormal: T.Vector3[] = [];
  const vertexClass: { kind: Kind; group: Group }[] = [];
  for (let v = 0; v < verts.length / 3; v++) {
    vertexNormal.push(gradient(verts[v * 3], verts[v * 3 + 1], verts[v * 3 + 2], new T.Vector3()));
    vertexClass.push(classify(verts[v * 3], verts[v * 3 + 1], verts[v * 3 + 2]));
  }
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), face = new T.Vector3();
  for (let t = 0; t < count; t += 3) {
    let ids = [tris[t], tris[t + 1], tris[t + 2]];
    a.fromArray(verts, ids[0] * 3); b.fromArray(verts, ids[1] * 3); c.fromArray(verts, ids[2] * 3);
    face.subVectors(b, a).cross(c.clone().sub(a));
    // Wind every face outward, checked against the field's gradient.
    if (face.dot(vertexNormal[ids[0]].clone().add(vertexNormal[ids[1]]).add(vertexNormal[ids[2]])) < 0) ids = [ids[0], ids[2], ids[1]];
    ids.forEach((id, n) => {
      positions.set(verts.slice(id * 3, id * 3 + 3), (t + n) * 3);
      vertexNormal[id].toArray(normals, (t + n) * 3);
      kinds[t + n] = vertexClass[id].kind;
      groups[t + n] = vertexClass[id].group;
      faceGroups[t + n] = groupCode(vertexClass[ids[0]].group);
    });
  }
  cached = { positions, normals, kinds, groups, faceGroups };
  return cached;
}
