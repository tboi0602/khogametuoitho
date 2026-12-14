import { elevation } from "../../../logic/water";
import * as T from "three";
import { forage } from "../../../logic/forest";
import type { MapId } from "../../../logic/maps";
import { shapes } from "../shapes";
import { forest } from "./vegetation/forest";
import { grass } from "./vegetation/grass";
import { undergrowth } from "./vegetation/undergrowth";
import { runestones } from "./vegetation/runestones";
import type { Wind } from "../materials/wind";
import type { Volume } from "./chunks";
import type { Tier } from "../quality/tiers";
export function grove(map: MapId, wind: Wind) {
  const fruit = forage[map];
  const trees = forest(map),
    land = trees.group,
    lawn = grass(map, wind),
    flowers = undergrowth(map);
  if (map === "oak" || map === "glow") land.add(runestones(map));
  const bush = shapes(),
    berry = shapes();
  for (let j = 0; j < 6; j++)
    bush.lobe(
      j % 2 ? 0x57982c : 0x30732f,
      0.43 * Math.cos(j),
      0.45,
      0.43 * Math.sin(j),
      1.12,
      1.04,
      1.08,
      j,
      true,
    );
  for (let j = 0; j < 9; j++)
    berry.lobe(
      0xff3021,
      0.67 * Math.cos(j * 2.4),
      0.84 + (j % 2) * 0.14,
      0.67 * Math.sin(j * 2.4),
      0.3,
      0.32,
      0.3,
      j,
      true,
    );
  const leaves = bush.mesh(),
    red = berry.mesh();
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
      .setPosition(x, elevation({ x, z }, map), z);
    bushes.setMatrixAt(i, matrix);
    return matrix;
  });
  berries.frustumCulled = false;
  const group = new T.Group();
  group.add(land, lawn.mesh, flowers.group, bushes, berries);
  return {
    group,
    land,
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
      berries.count = 0;
      for (let i = 0; i < food.length; i++)
        if (food[i]) berries.setMatrixAt(berries.count++, matrices[i]);
      berries.instanceMatrix.needsUpdate = true;
    },
  };
}
