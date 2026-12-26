import * as T from "three";
import { expect, it } from "vitest";
import { BIND_PARTS, HIP_X, LEG_SCALE, PART_INDEX, TORSO_SCALE } from "../../../../../logic/ragdoll/anatomy";
import { fabric } from "./fabric";
import { pantsBase } from "./pants-base";

it("builds a continuous smooth hip-to-leg mesh without a hanging crotch bulge or inverted faces", () => {
  const f = fabric();
  pantsBase(f, new T.Color("#5955a4"));
  const geometry = f.finish();
  try {
    const pos = geometry.attributes.position;
    const norm = geometry.attributes.normal;
    const skinIdx = geometry.attributes.skinIndex;
    const skinW = geometry.attributes.skinWeight;
    const index = geometry.index!.array;

    // 1. Verify standing-pose skinned positions are smooth and the crotch arch stays high (no hanging butt triangle).
    let minCenterY = Infinity;
    let maxOuterHipX = 0;
    const skinned: T.Vector3[] = [];
    const hipY = 0.84;
    const pelvisY = BIND_PARTS[PART_INDEX.pelvis].at[1];
    const hipWorldY = pelvisY + TORSO_SCALE * (hipY - pelvisY);
    for (let v = 0; v < pos.count; v++) {
      const bx = pos.getX(v), by = pos.getY(v), bz = pos.getZ(v);
      let sx = 0, sy = 0, sz = 0;
      for (let k = 0; k < 4; k++) {
        const w = skinW.getComponent(v, k);
        if (!w) continue;
        const b = skinIdx.getComponent(v, k);
        if (b === PART_INDEX.pelvis || b === PART_INDEX.chest) {
          sx += w * bx;
          sy += w * (pelvisY + TORSO_SCALE * (by - pelvisY));
          sz += w * bz;
        } else if (b === PART_INDEX.thighL) {
          sx += w * (HIP_X + LEG_SCALE * (bx - HIP_X));
          sy += w * (hipWorldY + LEG_SCALE * (by - hipY));
          sz += w * (LEG_SCALE * bz);
        } else if (b === PART_INDEX.thighR) {
          sx += w * (-HIP_X + LEG_SCALE * (bx + HIP_X));
          sy += w * (hipWorldY + LEG_SCALE * (by - hipY));
          sz += w * (LEG_SCALE * bz);
        }
      }
      skinned.push(new T.Vector3(sx, sy, sz));
      if (Math.abs(sx) < 0.01 && sy < 1.0) minCenterY = Math.min(minCenterY, sy);
      if (sy > hipWorldY - 0.06 && sy < hipWorldY + 0.04) maxOuterHipX = Math.max(maxOuterHipX, Math.abs(sx));
    }
    expect(minCenterY).toBeGreaterThan(hipWorldY - 0.06);
    expect(maxOuterHipX).toBeGreaterThan(0.25);

    // 2. Verify all faces point outward and the hip/crotch junction has zero open seams.
    const edges = new Map<number, number>();
    const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
    const face = new T.Vector3(), avg = new T.Vector3();
    let minFacing = 1;
    for (let i = 0; i < index.length; i += 3) {
      const i0 = index[i], i1 = index[i + 1], i2 = index[i + 2];
      a.copy(skinned[i0]);
      b.copy(skinned[i1]).sub(a);
      c.copy(skinned[i2]).sub(a);
      face.crossVectors(b, c);
      if (face.lengthSq() > 1e-12) {
        face.normalize();
        avg
          .fromBufferAttribute(norm, i0)
          .add(b.fromBufferAttribute(norm, i1))
          .add(c.fromBufferAttribute(norm, i2))
          .normalize();
        minFacing = Math.min(minFacing, face.dot(avg));
      }
      for (const [u, v] of [
        [i0, i1],
        [i1, i2],
        [i2, i0],
      ]) {
        const key = Math.min(u, v) * pos.count + Math.max(u, v);
        edges.set(key, (edges.get(key) ?? 0) + 1);
      }
    }
    expect(minFacing).toBeGreaterThan(0);

    // Only the tiny top waist pole and knee tips may have open boundary edges.
    const kneeTipY = hipWorldY + LEG_SCALE * (0.45 - hipY);
    const waistTopY = pelvisY + TORSO_SCALE * (1.055 - pelvisY);
    const seamHoles = [...edges].filter(([key, count]) => {
      if (count === 2) return false;
      const v0 = Math.floor(key / pos.count);
      const y = skinned[v0].y;
      return y >= kneeTipY && y <= waistTopY;
    });
    expect(seamHoles).toHaveLength(0);
  } finally {
    geometry.dispose();
  }
});
