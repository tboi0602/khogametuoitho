import type { Volume } from "../../arena/chunks";
import * as T from "three";
import { deer } from "./body";
import { createPose } from "./pose";
import { skinBatch } from "./skin-batch";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";

// Use the procedural herd immediately and swap both LODs together once ready.
export function instancedHerd() {
  const group = new T.Group();
  const template = deer();
  const models = Array.from({ length: 109 }, (_, i) =>
    i === 0 ? template : deer(template.root.clone()),
  );
  // Subtle deterministic coat tint per deer so the herd feels organic without
  // singling out player deer from NPCs.
  const tints = models.map((_, i) => {
    const h = Math.abs(Math.sin(i * 12.9898 + 78.233) * 43758.5453) % 1;
    const tone = 0.95 + h * 0.1;
    return new T.Color(tone, tone * (0.985 + h * 0.03), tone * (0.97 + h * 0.04));
  });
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
  let rigged: ReturnType<typeof install> | undefined;
  let disposed = false;
  function install([close, distant]: GLTF[]) {
    const asset = close.scene.getObjectByName("Fawn") as T.SkinnedMesh;
    const low = distant.scene.getObjectByName("Fawn") as T.SkinnedMesh;
    if (disposed) {
      asset.geometry.dispose();
      low.geometry.dispose();
      return;
    }
    const poses = models.map(() => createPose(asset, close.animations));
    const near = skinBatch(
      asset.geometry,
      asset.skeleton.bones.length,
      models.length,
      true,
    );
    const far = skinBatch(
      low.geometry,
      asset.skeleton.bones.length,
      models.length,
      false,
    );
    for (const b of batches) {
      group.remove(b);
      b.dispose();
      b.geometry.dispose();
      (b.material as T.Material).dispose();
    }
    parts.length = batches.length = 0;
    models.forEach((model, i) => model.attach(poses[i]));
    group.add(near.batch, far.batch);
    return { poses, near, far };
  }
  return {
    group,
    models,
    applyLoaded(assets: [GLTF, GLTF]) {
      rigged = install(assets);
      return !!rigged;
    },
    async load(loader = new GLTFLoader()) {
      const assets = await Promise.all(
        ["fawn", "fawn-far"].map((name) =>
          loader.loadAsync("/games/mist-herd/" + name + ".glb"),
        ),
      );
      rigged = install(assets);
      return !!rigged;
    },
    dispose() {
      disposed = true;
    },
    flush(camera: T.Camera, volume: Volume, far: number, limited = false) {
      let count = 0;
      if (rigged) {
        rigged.near.batch.count = rigged.far.batch.count = 0;
        rigged.far.batch.castShadow = !limited;
      }
      models.forEach(({ root }, i) => {
        if (!root.visible) return;
        const { x, z } = root.position;
        const distance = Math.hypot(
          x - camera.position.x,
          z - camera.position.z,
        );
        if (distance > far + 2 || !volume.seen(x, 1.6, z, 2.7)) return;
        root.updateMatrixWorld(true);
        if (rigged) {
          const lod = distance < (limited ? 6 : 12) ? rigged.near : rigged.far;
          lod.append(root.matrixWorld, rigged.poses[i].skeleton, tints[i]);
          return;
        }
        for (let j = 0; j < batches.length; j++)
          batches[j].setMatrixAt(count, parts[i][j].matrixWorld);
        count++;
      });
      if (rigged) {
        rigged.near.flush();
        rigged.far.flush();
        return;
      }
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
