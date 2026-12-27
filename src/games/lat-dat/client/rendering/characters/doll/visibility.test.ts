import * as T from "three";
import { expect, it } from "vitest";
import { PART_INDEX } from "../../../../logic/ragdoll/anatomy";
import { BODY_STRIDE } from "../../../../logic/snapshot";
import { dollVisibility } from "./visibility";

it("keeps a shadow caster behind the camera, then poses it immediately on a turn", () => {
  const camera = new T.PerspectiveCamera(60, 1, 0.1, 100);
  const sun = new T.OrthographicCamera(-10, 10, 10, -10, 0.1, 50);
  sun.position.z = 20;
  sun.updateMatrixWorld();
  const shadows = new T.Frustum().setFromProjectionMatrix(
    new T.Matrix4().multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse),
  );
  const limbs = new Array((PART_INDEX.pelvis + 1) * BODY_STRIDE).fill(0);
  limbs[PART_INDEX.pelvis * BODY_STRIDE + 2] = 900;
  const visibility = dollVisibility();
  visibility.update(camera, shadows);
  expect(visibility.needsPose(limbs)).toBe(true);
  expect(visibility.needsPose(limbs, false)).toBe(false);
  visibility.update(camera, null);
  expect(visibility.needsPose(limbs)).toBe(false);
  camera.rotation.y = Math.PI;
  visibility.update(camera, null);
  expect(visibility.needsPose(limbs, false)).toBe(true);
});
