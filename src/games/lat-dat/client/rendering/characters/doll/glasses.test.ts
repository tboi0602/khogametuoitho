import * as T from "three";
import { expect, it } from "vitest";
import { GLASSES } from "../../../../logic/look";
import { buildGlasses } from "./glasses";
import { disposeTree } from "./material";
import { mergeClay } from "./merge-clay";
import { HEAD_CENTER, HEAD_R } from "./proportions";

it("keeps both sunglass lenses front-facing after merging, and leaves eyes visible in open frames", () => {
  expect(buildGlasses(0)).toBeNull();
  for (let i = 1; i < GLASSES.length; i++) {
    const frames = buildGlasses(i)!;
    const head = mergeClay([frames]);
    head.updateMatrixWorld(true);
    try {
      expect(head.children).toHaveLength(1);
      for (const sign of [-1, 1]) {
        const ray = new T.Raycaster(new T.Vector3(sign * 0.34 * HEAD_R, HEAD_CENTER[1], 1), new T.Vector3(0,0,-1));
        expect(ray.intersectObject(head).length > 0, GLASSES[i]).toBe([3, 4, 6].includes(i));
      }
    } finally {
      disposeTree(frames);
      disposeTree(head);
    }
  }
});
