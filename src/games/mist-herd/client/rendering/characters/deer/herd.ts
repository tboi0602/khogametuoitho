import type { Volume } from "../../arena/chunks";
import * as T from "three";
import { deer } from "./body";

// Independent joint transforms, shared mesh data and one draw per body part.
export function instancedHerd() {
  const group = new T.Group();
  const template = deer();
  const models = Array.from({ length: 109 }, (_, i) =>
    i === 0 ? template : deer(template.root.clone()),
  );
  const parts = models.map(({ root }) => {
    const meshes: T.Mesh[] = [];
    root.traverse((o) => {
      if (o instanceof T.Mesh) meshes.push(o);
    });
    return meshes;
  });
  const batches = parts[0].map((m) => {
    const batch = new T.InstancedMesh(m.geometry, m.material, models.length);
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
    batch.frustumCulled = false;
    batch.castShadow = true;
    group.add(batch);
    return batch;
  });
  return {
    group,
    models,
    flush(camera: T.Camera, volume: Volume, far: number, limited = false) {
      let count = 0;
      models.forEach(({ root }, i) => {
        if (!root.visible) return;
        const { x, z } = root.position;
        root.updateMatrixWorld(true);
        if (
          Math.hypot(x - camera.position.x, z - camera.position.z) > far + 2 ||
          !volume.seen(x, 1.6, z, 2.7)
        )
          return;
        for (let j = 0; j < batches.length; j++)
          batches[j].setMatrixAt(count, parts[i][j].matrixWorld);
        count++;
      });
      for (let i = 0; i < batches.length; i++) {
        const b = batches[i];
        // Retain torso and head shadows on battery-constrained devices.
        b.castShadow = !limited || i === 1 || i === 2;
        b.count = count;
        b.visible = count > 0;
        b.instanceMatrix.clearUpdateRanges();
        if (count) {
          b.instanceMatrix.addUpdateRange(0, count * 16);
          b.instanceMatrix.needsUpdate = true;
        }
      }
    },
  };
}
