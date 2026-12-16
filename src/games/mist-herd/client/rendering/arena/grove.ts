import { elevation } from "../../../logic/water";
import * as T from "three";
import { forage } from "../../../logic/forest";
import type { MapId } from "../../../logic/maps";
import { foliageAtlas } from "./vegetation/foliage";
import { shrub } from "./vegetation/shrubs";
import { forest } from "./vegetation/forest";
import { grass } from "./vegetation/grass";
import { undergrowth } from "./vegetation/undergrowth";
import { runestones } from "./vegetation/runestones";
import type { Wind } from "../materials/wind";
import type { Volume } from "./chunks";
import type { Tier } from "../quality/tiers";
export function grove(map: MapId, wind: Wind) {
  const fruit = forage[map];
  const atlas = foliageAtlas();
  const trees = forest(map, atlas),
    land = trees.group,
    lawn = grass(map, wind),
    flowers = undergrowth(map, atlas);
  if (map === "oak" || map === "glow") land.add(runestones(map));
  const { leaves, red } = shrub(atlas, true);
  const bushes = new T.InstancedMesh(
      leaves.geometry,
      leaves.material,
      fruit.length,
    ),
    berries = new T.InstancedMesh(red.geometry, red.material, fruit.length);
  const matrices = fruit.map(({ x, z, nutrition }, i) => {
    const k = nutrition === 15 ? 0.62 : nutrition === 30 ? 0.9 : 1.25;
    const matrix = new T.Matrix4()
      .makeScale(k, k, k)
      .multiply(new T.Matrix4().makeRotationY(i * 2.4))
      .setPosition(x, elevation({ x, z }, map), z);
    return matrix;
  });
  bushes.frustumCulled = false;
  bushes.name = "Forage foliage";
  berries.name = "Ripe berries";
  berries.frustumCulled = false;
  const group = new T.Group();
  group.add(land, lawn.mesh, flowers.group, bushes, berries);
  return {
    group,
    land,
    dispose: () => atlas.dispose(),
    update(
      camera: T.Camera,
      volume: Volume,
      tier: Tier,
      fog: number,
      food: boolean[],
    ) {
      trees.update(camera, volume, tier, fog);
      lawn.update(camera, volume, tier);
      flowers.update(camera, volume, tier);
      bushes.count = berries.count = 0;
      for (let i = 0; i < matrices.length; i++) {
        const m = matrices[i],
          { x, z } = fruit[i];
        if (
          !volume.seen(x, m.elements[13] + 0.6, z, 1.8) ||
          Math.hypot(x - camera.position.x, z - camera.position.z) > fog + 2
        )
          continue;
        bushes.setMatrixAt(bushes.count++, m);
        if (food[i]) berries.setMatrixAt(berries.count++, m);
      }
      bushes.instanceMatrix.needsUpdate = true;
      berries.instanceMatrix.needsUpdate = true;
    },
  };
}
