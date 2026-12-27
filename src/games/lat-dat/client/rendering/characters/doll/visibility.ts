import * as T from "three";
import { PART_INDEX } from "../../../../logic/ragdoll/anatomy";
import { BODY_STRIDE } from "../../../../logic/snapshot";

/** Test the whole doll before updating its bones, clothes and facial animation.
 * Include headwear, outstretched hands and a margin for camera shake. */
export function dollVisibility() {
  const view = new T.Frustum(), matrix = new T.Matrix4();
  const bounds = new T.Sphere(new T.Vector3(), 3);
  const hip = PART_INDEX.pelvis * BODY_STRIDE;
  let shadows: T.Frustum | null = null;
  return {
    update(camera: T.PerspectiveCamera, shadowFrustum: T.Frustum | null) {
      camera.updateMatrixWorld();
      view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      shadows = shadowFrustum;
    },
    needsPose(packed: readonly number[], casts = true) {
      bounds.center.set(packed[hip] / 100, packed[hip + 1] / 100, packed[hip + 2] / 100);
      return view.intersectsSphere(bounds) || (casts && !!shadows && shadows.intersectsSphere(bounds));
    },
  };
}

export type DollVisibility = ReturnType<typeof dollVisibility>;
