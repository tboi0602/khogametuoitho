import * as T from "three";
import { describe, expect, it } from "vitest";
import { defaultLook } from "../../../../logic/look";
import { buildDoll } from "./body";
import { attachCeremonyGear } from "./ceremony-props";
import { fallbackDoll } from "./doll-mesh";

function countMeshes(root: T.Object3D): number {
  let n = 0;
  root.traverse((o) => {
    if (o instanceof T.Mesh) n++;
  });
  return n;
}

function stubHeadlessCanvas() {
  const noop = () => {};
  const ctx = new Proxy<Record<string, unknown>>(
    {
      createLinearGradient: () => ({ addColorStop: noop }),
      createRadialGradient: () => ({ addColorStop: noop }),
    },
    { get: (target, prop) => (prop in target ? target[prop as string] : noop) },
  );
  const prev = (globalThis as { document?: unknown }).document;
  (globalThis as { document?: unknown }).document = {
    createElement: () => ({ width: 0, height: 0, getContext: () => ctx }),
  };
  return () => {
    if (prev === undefined) delete (globalThis as { document?: unknown }).document;
    else (globalThis as { document?: unknown }).document = prev;
  };
}

describe("Đội Nghi Lễ uniform & mounted props", () => {
  it("mounts berets, flag, bass/snare drums, drumsticks and trumpets inside model.root and sews white+red uniform", () => {
    const restore = stubHeadlessCanvas();
    try {
      const mesh = fallbackDoll();
      const model = buildDoll(defaultLook(0), mesh, { uniform: "ceremony" });

      // Verify the skinned ceremony uniform contains BOTH crisp white fabric AND crimson red collar/braids!
      const outfitMesh = model.root.getObjectByName("outfit") as T.SkinnedMesh | undefined;
      expect(outfitMesh).toBeDefined();
      const colors = outfitMesh!.geometry.getAttribute("color") as T.BufferAttribute;
      let whiteVerts = 0;
      let redVerts = 0;
      for (let i = 0; i < colors.count; i++) {
        const r = colors.getX(i),
          g = colors.getY(i),
          b = colors.getZ(i);
        if (r > 0.85 && g > 0.85 && b > 0.85) whiteVerts++;
        if (r > 0.5 && g < 0.12 && b < 0.15) redVerts++;
      }
      expect(whiteVerts).toBeGreaterThan(200);
      expect(redVerts).toBeGreaterThan(100);

      const baseMeshes = countMeshes(model.root);
      // Merged single-draw-call assets: beret(1), flag(+pole+cloth=3), drum(+drum+2 sticks=4), trumpet(+bugle=2)!
      for (const [role, bigDrum, expectedAddedMeshes] of [
        ["escort", false, 1],
        ["flag", false, 3],
        ["drum", false, 4],
        ["drum", true, 4],
        ["trumpet", false, 2],
      ] as const) {
        const gear = attachCeremonyGear(model, role, bigDrum);
        const withGear = countMeshes(model.root);

        expect(withGear - baseMeshes).toBe(expectedAddedMeshes);
        gear.update(1.25);
        gear.dispose();
        expect(countMeshes(model.root)).toBe(baseMeshes);
      }
      model.dispose();
    } finally {
      restore();
    }
  }, 20_000);
});
