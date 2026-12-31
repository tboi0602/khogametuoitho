import * as T from "three";
import type { BodyBuild } from "../../../../logic/look";
import { PART_INDEX, SIDE, type Side } from "../../../../logic/ragdoll/anatomy";
import { bodyProfile } from "./body-shape";
import type { DollMesh } from "./doll-mesh";
import { torso } from "./garments/fabric";

// A rectangular patch on either side of the chest turns into a circular
// opening. The first moving ring shares its edges with this patch.
export const SIDES = 32;
export const ROOT_Y = 1.514;
const half = 0.137;
const quarter = SIDES / 4;
const low = ROOT_Y - half, high = ROOT_Y + half;
const tau = 2 * Math.PI;

export function bareSurface(mesh: DollMesh, build: BodyBuild = "male") {
  const prof = bodyProfile(build);
  const openingRadius = 0.106 * prof.armRadius;
  const positions: number[] = [], normals: number[] = [], colors: number[] = [];
  const joints: number[] = [], weights: number[] = [], indices: number[] = [];
  const heads = new Map<number, number>();
  function head(v: number) {
    let id = heads.get(v);
    if (id !== undefined) return id;
    id = positions.length / 3;
    heads.set(v, id);
    for (let j = 3 * v; j < 3 * v + 3; j++) {
      positions.push(mesh.positions[j]);
      normals.push(mesh.normals[j]);
      colors.push(mesh.occlusion[j]);
    }
    for (let j = 4 * v; j < 4 * v + 4; j++) {
      joints.push(mesh.skinIndex[j]);
      weights.push(mesh.skinWeight[j]);
    }
    return id;
  }
  // Preserve the loaded head, including its facial surface and neck.
  for (let i = 0; i < (mesh.index?.length ?? mesh.faceGroups.length); i += 3) {
    const a = mesh.index?.[i] ?? i, b = mesh.index?.[i + 1] ?? i + 1, c = mesh.index?.[i + 2] ?? i + 2;
    if (Math.max(mesh.positions[a * 3 + 1], mesh.positions[b * 3 + 1], mesh.positions[c * 3 + 1]) > 1.678) {
      indices.push(head(a), head(b), head(c));
    }
  }

  function vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number) {
    const id = positions.length / 3;
    positions.push(x, y, z);
    normals.push(nx, ny, nz);
    colors.push(1, 1, 1);
    const t = torso(y)[2];
    joints.push(PART_INDEX.pelvis, PART_INDEX.chest, 0, 0);
    weights.push(1 - t, t, 0, 0);
    return id;
  }

  function bridge(a: number[], b: number[], sign: number, closed = true) {
    for (let i = 0; i < a.length - (closed ? 0 : 1); i++) {
      const j = (i + 1) % a.length;
      if (sign > 0) indices.push(a[i], a[j], b[i], a[j], b[j], b[i]);
      else indices.push(a[i], b[i], a[j], a[j], b[i], b[j]);
    }
  }

  const seam = new Map<string, number>();
  function chest(side: number, y: number, angle: number) {
    const ribs = T.MathUtils.smoothstep(y, 1.13, 1.41);
    const neck = T.MathUtils.smoothstep(y, 1.56, 1.705);
    const [tw, td] = prof.torsoScale(y);
    const w = (0.214 + 0.012 * ribs - 0.132 * neck) * tw;
    const d = (0.205 + 0.017 * ribs - 0.128 * neck) * td;
    const nx = side * Math.cos(angle), nz = Math.sin(angle);
    // Weld the halves on the centre lines of the chest and back.
    const key = Math.abs(nx) < 1e-6 ? y.toFixed(6) + "/" + Math.sign(nz) : "";
    const old = key && seam.get(key);
    if (typeof old === "number") return old;
    const id = vertex(w * nx, y, d * nz, nx, neck, nz);
    if (key) seam.set(key, id);
    return id;
  }

  const [, chestDepthScale] = prof.torsoScale(ROOT_Y);
  const chestDepthAtRoot = 0.222 * chestDepthScale;

  function trunk(side: Side) {
    const sign = SIDE[side];
    const row = (y: number) => Array.from({ length: quarter + 1 }, (_, i) =>
      chest(sign, y, (i / quarter - 0.5) * Math.PI));
    let bottom = row(0.948);
    for (const y of [0.99, 1.05, 1.11, 1.18, 1.25, 1.32, low]) {
      const next = row(y);
      bridge(bottom, next, -sign, false);
      bottom = next;
    }
    const top = row(high);
    let last = top;
    for (const y of [1.678, 1.715]) {
      const next = row(y);
      bridge(last, next, -sign, false);
      last = next;
    }
    // Unwrap the perimeter starting at twelve o'clock, looking in from +X.
    let ring = Array.from({ length: SIDES }, (_, i) => {
      const k = (i + quarter / 2) % SIDES;
      if (k <= quarter) return top[k];
      if (k < 2 * quarter) return chest(sign, high - 2 * half * (k / quarter - 1), Math.PI / 2);
      if (k <= 3 * quarter) return bottom[3 * quarter - k];
      return chest(sign, low + 2 * half * (k / quarter - 3), -Math.PI / 2);
    });
    const border = ring;
    for (const t of [0.34, 0.68, 1]) {
      const next = border.map((id, i) => {
        const angle = tau * i / SIDES;
        const start = Math.atan2(positions[3 * id + 2], Math.abs(positions[3 * id]));
        const u = Math.asin(T.MathUtils.clamp((openingRadius * Math.sin(angle)) / chestDepthAtRoot, -0.95, 0.95));
        const y = T.MathUtils.lerp(positions[3 * id + 1], ROOT_Y + openingRadius * Math.cos(angle), t);
        return chest(sign, y, T.MathUtils.lerp(start, u, t));
      });
      bridge(ring, next, sign);
      ring = next;
    }
    return ring;
  }

  const openings = { L: trunk("L"), R: trunk("R") };
  const start = positions.length;
  function arm(side: Side, count: number) {
    let ring = openings[side];
    const offset = positions.length / 3;
    for (let j = 0; j < count; j++) {
      const next = Array.from({ length: SIDES }, () => vertex(0, ROOT_Y, 0, 0, 1, 0));
      bridge(ring, next, SIDE[side]);
      ring = next;
    }
    const tip = vertex(0, ROOT_Y, 0, 0, 1, 0);
    for (let i = 0; i < SIDES; i++) {
      const a = ring[i], b = ring[(i + 1) % SIDES];
      if (side === "L") indices.push(a, b, tip);
      else indices.push(b, a, tip);
    }
    return offset;
  }

  function finish() {
    const geometry = new T.BufferGeometry();
    const position = new T.Float32BufferAttribute(positions, 3).setUsage(T.DynamicDrawUsage);
    const normal = new T.Float32BufferAttribute(normals, 3).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute("position", position);
    // The procedural arms move in chest space. A bent forearm may cross
    // the scar's coordinates, but must never receive its paint.
    const trunkAttr = new Uint8Array(positions.length / 3).fill(1, 0, start / 3);
    geometry.setAttribute("trunk", new T.BufferAttribute(trunkAttr, 1));
    geometry.setAttribute("normal", normal);
    geometry.setAttribute("skinIndex", new T.Uint16BufferAttribute(joints, 4));
    geometry.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
    geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.setDrawRange(0, indices.length);
    const length = positions.length - start;
    function upload() {
      for (const attr of [position, normal]) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(start, length);
        attr.needsUpdate = true;
      }
    }
    return { geometry, position, normal, upload };
  }
  return { arm, finish };
}
