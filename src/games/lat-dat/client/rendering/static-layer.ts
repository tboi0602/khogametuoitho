import type * as T from "three";

/** Scenery that never moves: place it once instead of recomposing every matrix each frame. */
export function freeze(layer: T.Object3D) {
  layer.updateMatrixWorld(true);
  layer.traverse((object) => { object.matrixAutoUpdate = false; });
}
