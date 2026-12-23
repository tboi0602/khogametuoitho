import { releaseSurface } from "../../../painting/surface-paint";
import { attachStride, runningRig } from "./gait";
import { buildFigurineCage } from "./figurine-cage";
import { quadMeshToGeometry, subdivideQuads } from "./catmull-clark";
import * as T from "three";
import { localBones, surface } from "../../../../logic/doll";

/**
 * Builds one seamless, Blender-grade Catmull-Clark Subdivision Surface BufferGeometry
 * for a character pose (100% watertight pure-quad manifold subdivided to Level 2),
 * with soft porcelain crease occlusion, 100% non-overlapping per-control-quad UVs,
 * and walking morph targets.
 */
export function sculpt(pose: number, rig = localBones(pose)) {
  const flatFeet = ![1, 5, 8, 10, 13, 22].includes(pose);
  const cage = buildFigurineCage(rig, flatFeet);
  const smooth = subdivideQuads(cage, 2);
  const { geometry: g } = quadMeshToGeometry(smooth, 2);

  const posAttr = g.attributes.position;
  const normAttr = g.attributes.normal;
  const vertCount = posAttr.count;

  // Ground the subdivided figurine cleanly on y = 0 so vinyl soles sit flush on the floor,
  // and offset X by an invisible 2e-5 (0.03 mm) so exact x = 0 symmetry rays never slip
  // through Moller-Trumbore shared meridian edges in THREE.Raycaster.
  let minY = Infinity;
  for (let i = 0; i < vertCount; i++) {
    const y = posAttr.getY(i);
    if (y < minY) minY = y;
  }
  const shiftY = Number.isFinite(minY) && Math.abs(minY) > 1e-4 ? minY : 0;
  for (let i = 0; i < vertCount; i++) {
    posAttr.setX(i, posAttr.getX(i) + 2e-5);
    if (shiftY) posAttr.setY(i, posAttr.getY(i) - shiftY);
  }
  posAttr.needsUpdate = true;

  // Bake soft porcelain ambient occlusion in neck collar, armpit, and inner-leg creases
  const occlusion = new Float32Array(vertCount);
  for (let i = 0; i < vertCount; i++) {
    const x = posAttr.getX(i),
      y = posAttr.getY(i),
      z = posAttr.getZ(i);
    const nx = normAttr.getX(i),
      ny = normAttr.getY(i),
      nz = normAttr.getZ(i);
    const probe = (r: number) =>
      Math.max(
        0,
        Math.min(
          1,
          surface(rig, x + r * nx, y + r * ny + shiftY, z + r * nz, 1) / r,
        ),
      );
    occlusion[i] = 0.72 + 0.17 * probe(0.032) + 0.11 * probe(0.088);
  }
  g.setAttribute("occlusion", new T.BufferAttribute(occlusion, 1));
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
