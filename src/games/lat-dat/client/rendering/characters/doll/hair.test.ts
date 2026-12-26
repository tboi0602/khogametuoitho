import * as T from "three";
import { expect, it } from "vitest";
import { animeGear, HAIR_STYLES, HATS } from "../../../../logic/look";
import { buildHair } from "./hair";
import { mergeClay } from "./merge-clay";
import { clayMaterial, disposeTree } from "./material";
import { STRAW_BRIM } from "./proportions";

it("keeps every haircut static, finite and in the same draw as the nose", () => {
  const paint = clayMaterial({ color: "#6b4226" });
  const nose = new T.Mesh(new T.SphereGeometry(0.05, 8, 6), clayMaterial());
  expect(buildHair(0, paint)).toBeNull();
  for (let style = 1; style < HAIR_STYLES.length; style++) {
    const hair = buildHair(style, paint)!;
    const merged = mergeClay([nose, hair]);
    try {
      expect(merged.children).toHaveLength(1);
      const { position, normal } = hair.geometry.attributes;
      expect(position.array.every(Number.isFinite)).toBe(true);
      expect(normal.array.every(Number.isFinite)).toBe(true);
      expect(position).toMatchObject({ usage: T.StaticDrawUsage });
      expect(hair.geometry.index!.count / 3).toBeLessThan(5000);
      // From the front, no section of fringe should cover either eye.
      const ray = new T.Raycaster();
      hair.updateMatrixWorld(true);
      for (const x of [-0.087, 0.087]) {
        ray.set(new T.Vector3(x, 0.057, 1), new T.Vector3(0, 0, -1));
        expect(ray.intersectObject(hair).some(hit => hit.point.z > 0)).toBe(false);
      }
    } finally {
      hair.geometry.dispose();
      disposeTree(merged);
    }
  }
  paint.dispose();
  disposeTree(nose);
});

it("tucks the crown under the straw hat and forehead band on every haircut", () => {
  const paint = clayMaterial();
  const axis = new T.Vector3(1, 0, 0), p = new T.Vector3();
  for (const gear of ["straw", "leaf"]) {
    const hat = HATS.findIndex((_, i) => animeGear(i) === gear);
    for (let style = 1; style < HAIR_STYLES.length; style++) {
      const hair = buildHair(style, paint, hat)!;
      const { position } = hair.geometry.attributes;
      let widest = 0;
      for (let i = 0; i < position.count; i++) {
        p.fromBufferAttribute(position, i);
        if (gear === "straw") {
          p.applyAxisAngle(axis, -STRAW_BRIM.pitch);
          if (p.y < 0.65 || p.y > 0.9) continue;
        } else if (p.y < 0.29 || p.y > 0.732) continue;
        widest = Math.max(widest, Math.hypot(p.x, p.z));
      }
      expect(widest).toBeGreaterThan(0);
      expect(widest).toBeLessThan(gear === "straw" ? 1.04 : 1.1);
      hair.geometry.dispose();
    }
  }
  paint.dispose();
});
