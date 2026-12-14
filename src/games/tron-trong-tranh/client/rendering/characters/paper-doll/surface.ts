import { releaseSurface } from "../../../painting/surface-paint";
import { attachStride, runningRig } from "./gait";
import * as T from "three";
import { MarchingCubes } from "three/examples/jsm/objects/MarchingCubes.js";
import { localBones, distance, surface } from "../../../../logic/doll";

// Blend the whole pose into a single surface. Only the texture coordinates
// split at joints, so the silhouette and normals remain continuous.
export function sculpt(pose: number, rig = localBones(pose)) {
  const n = 72,
    scale = 0.67;
  const material = new T.MeshBasicMaterial();
  const field = new MarchingCubes(n, material, false, false, 36000);
  field.isolation = 0;
  const coord = (i: number) => ((i * 2) / n - 1) * scale;
  const lo = (axis: "x" | "y" | "z", d: "dx" | "dy" | "dz") =>
    Math.max(
      1,
      Math.floor(
        (((Math.min(...rig.map((b) => b[axis] + Math.min(0, b[d]) - b.r)) -
          (axis === "y" ? 0.5 : 0)) /
          scale +
          1) *
          n) /
          2,
      ) - 2,
    );
  const hi = (axis: "x" | "y" | "z", d: "dx" | "dy" | "dz") =>
    Math.min(
      n - 1,
      Math.ceil(
        (((Math.max(...rig.map((b) => b[axis] + Math.max(0, b[d]) + b.r)) -
          (axis === "y" ? 0.5 : 0)) /
          scale +
          1) *
          n) /
          2,
      ) + 2,
    );
  const x0 = lo("x", "dx"),
    x1 = hi("x", "dx"),
    y0 = lo("y", "dy"),
    y1 = hi("y", "dy"),
    z1 = hi("z", "dz");
  field.field.fill(-1);
  for (let k = lo("z", "dz"); k < z1; k++)
    for (let j = y0; j < y1; j++)
      for (let i = x0; i < x1; i++) {
        field.field[i + n * (j + n * k)] = -surface(
          rig,
          coord(i),
          coord(j) + 0.5,
          coord(k),
          1,
        );
      }
  field.update();
  const g = new T.BufferGeometry();
  const pos = new T.BufferAttribute(
    field.positionArray.slice(0, field.count * 3),
    3,
  );
  g.setAttribute("position", pos);
  g.setAttribute(
    "normal",
    new T.BufferAttribute(field.normalArray.slice(0, field.count * 3), 3),
  );
  g.scale(scale, scale, scale);
  g.translate(0, 0.5, 0);
  g.normalizeNormals();

  // Bake local occlusion once per pose, including under the chin and between limbs.
  const normals = g.attributes.normal;
  const occlusion = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const probe = (r: number) =>
      Math.max(
        0,
        Math.min(
          1,
          surface(
            rig,
            x + r * normals.getX(i),
            y + r * normals.getY(i),
            z + r * normals.getZ(i),
            1,
          ) / r,
        ),
      );
    occlusion[i] = 0.55 + 0.25 * probe(0.036) + 0.2 * probe(0.105);
  }
  g.setAttribute("occlusion", new T.BufferAttribute(occlusion, 1));
  const uv = new T.BufferAttribute(new Float32Array(pos.count * 2), 2);
  const bounds = Array.from({ length: 6 }, (_, index) => {
    const box = new T.Box3();
    for (const b of rig)
      if (b.index === index)
        for (const t of [0, 1]) {
          const p = new T.Vector3(
            b.x + t * b.dx,
            b.y + t * b.dy,
            b.z + t * b.dz,
          );
          box.expandByPoint(p.clone().addScalar(b.r));
          box.expandByPoint(p.addScalar(-b.r));
        }
    return box;
  });
  const point = new T.Vector3(),
    center = new T.Vector3(),
    normal = new T.Vector3(),
    edge = new T.Vector3();
  for (let i = 0; i < pos.count; i += 3) {
    center.set(0, 0, 0);
    for (let j = 0; j < 3; j++)
      center.add(point.fromBufferAttribute(pos, i + j));
    center.divideScalar(3);
    let region = 0,
      best = Infinity;
    for (const b of rig) {
      const d = distance(b, center.x, center.y, center.z);
      if (d < best) {
        region = b.index;
        best = d;
      }
    }
    // Use separate charts for the six directions. Project along the dominant
    // triangle normal so a brush never wraps across a pole or cylinder seam.
    point.fromBufferAttribute(pos, i);
    normal
      .fromBufferAttribute(pos, i + 1)
      .sub(point)
      .cross(edge.fromBufferAttribute(pos, i + 2).sub(point));
    const nx = Math.abs(normal.x),
      ny = Math.abs(normal.y),
      nz = Math.abs(normal.z);
    const face = nx > ny && nx > nz ? 0 : ny > nz ? 1 : 2;
    const uAxis = face === 0 ? "z" : "x",
      vAxis = face === 1 ? "z" : "y";
    const back = normal.getComponent(face) < 0 ? 1 : 0;
    const box = bounds[region];
    for (let j = 0; j < 3; j++) {
      point.fromBufferAttribute(pos, i + j);
      const coord = (a: "x" | "y" | "z") =>
        T.MathUtils.clamp(
          (point[a] - box.min[a] + 0.04) / (box.max[a] - box.min[a] + 0.08),
          0.01,
          0.99,
        );
      uv.setXY(
        i + j,
        (face + coord(uAxis)) / 3,
        (region + (back + coord(vAxis)) / 2) / 6,
      );
    }
  }
  g.setAttribute("uv", uv);
  field.geometry.dispose();
  material.dispose();
  attachStride(g);
  return g;
}
export function shapes() {
  const cache = new Map<number, T.BufferGeometry>();
  return {
    run(sprint: boolean) {
      const key = sprint ? -2 : -1;
      if (!cache.has(key)) cache.set(key, sculpt(0, runningRig(sprint)));
      return cache.get(key)!;
    },
    get(pose: number) {
      if (!cache.has(pose)) cache.set(pose, sculpt(pose));
      return cache.get(pose)!;
    },
    dispose() {
      cache.forEach((g) => {
        releaseSurface(g);
        g.dispose();
      });
      cache.clear();
    },
  };
}
