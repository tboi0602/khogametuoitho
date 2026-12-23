import { relief } from "../../../../logic/landforms";
import * as T from "three";
import { obstacles, border } from "../../../../logic/forest";
import type { MapId } from "../../../../logic/maps";
import { tiers, type Tier } from "../../quality/tiers";
import { chunks, type Volume } from "../chunks";
import { rock } from "./rocks";
import { oak } from "./trees/oak";
import { cactus } from "./trees/cactus";
import { palm } from "./trees/coastal";
import { pine } from "./trees/pine";
import { mangrove } from "./trees/mangrove";
export function placements(map: MapId) {
  return [...obstacles[map], ...border].map((p, i) => ({
    ...p,
    variant: i % 3,
    kind: p.rock
      ? "rock"
      : map === "cove"
        ? "palm"
        : map === "canyon"
          ? "cactus"
          : map === "snow"
            ? "pine"
            : map === "mangrove"
              ? "mangrove"
              : i % 4 === 2
                ? "birch"
                : "oak",
    matrix: new T.Matrix4()
      .makeRotationY(i * 2.4)
      .scale(new T.Vector3().setScalar(p.rock ? p.radius : 1))
      .setPosition(p.x, relief(p, map), p.z),
  }));
}
export function forest(map: MapId, atlas: T.Texture) {
  const group = new T.Group(),
    items = placements(map);
  // Pack visible cells into a single draw per species and variant. Far trees
  // share one simplified silhouette per species.
  const batches = new Map<string, T.InstancedMesh>();
  function batch(p: (typeof items)[number], far: boolean) {
    const k = far ? 0 : p.variant,
      key = p.kind + (far ? "far" : k);
    let mesh = batches.get(key);
    if (!mesh) {
      const source = p.rock
        ? rock(map, k, far)
        : p.kind === "palm"
          ? palm(k, far)
          : p.kind === "cactus"
            ? cactus(k, far)
            : p.kind === "pine"
              ? pine(k, far)
              : p.kind === "mangrove"
                ? mangrove(k, far, atlas)
                : oak(map, k, far, p.kind === "birch", atlas);
      mesh = new T.InstancedMesh(
        source.geometry,
        source.material,
        items.length,
      );
      mesh.frustumCulled = false;
      mesh.receiveShadow = !far;
      mesh.castShadow = !far;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      batches.set(key, mesh);
      group.add(mesh);
    }
    return mesh;
  }
  const entries = items.map((p) => ({
    p,
    near: batch(p, false),
    far: batch(p, true),
  }));
  const grid = chunks(entries.map((e) => ({ ...e, x: e.p.x, z: e.p.z })));
  return {
    group,
    update(camera: T.Camera, view: Volume, tier: Tier, fog: number) {
      for (const b of batches.values()) b.count = 0;
      for (const cell of grid) {
        if (
          !view.seen(cell.x, 4, cell.z, 16) &&
          Math.hypot(cell.x - camera.position.x, cell.z - camera.position.z) >
            20
        )
          continue;
        for (const { p, near, far } of cell.items) {
          const d = Math.hypot(
            p.x - camera.position.x,
            p.z - camera.position.z,
          );
          if (d > fog + 8 || (d > 13 && !view.seen(p.x, 4, p.z, 6))) continue;
          const b = d < tiers[tier].tree ? near : far;
          b.setMatrixAt(b.count++, p.matrix);
        }
      }
      for (const b of batches.values()) {
        b.visible = b.count > 0;
        if (b.visible) {
          b.boundingSphere = null;
          b.instanceMatrix.clearUpdateRanges();
          b.instanceMatrix.addUpdateRange(0, b.count * 16);
          b.instanceMatrix.needsUpdate = true;
        }
      }
    },
  };
}
