import { shrub } from "./shrubs";
import * as T from "three";
import { inside, obstacles } from "../../../../logic/forest";
import { water } from "../../../../logic/water";
import type { MapId } from "../../../../logic/maps";
import { shapes } from "../../shapes";
import { seeded, chunks, type Volume } from "../chunks";
import { pathDistance, icy, relief, lakes } from "../../../../logic/landforms";
import type { Tier } from "../../quality/tiers";

function bloom(kind: number, map: MapId, atlas: T.Texture) {
  if (kind === 3) return shrub(atlas, false, map === "snow").leaves;
  const b = shapes(true);
  if (kind === 0) {
    b.rod(0x548226, [0, 0, 0], [0.04, 0.4, 0], 0.018);
    for (let j = 0; j < 6; j++)
      b.lobe(
        map === "bloom" ? 0xffb4da : map === "glow" ? 0x82ffff : 0xfffbea,
        0.04 + 0.084 * Math.sin(j * 1.047),
        0.43,
        0.084 * Math.cos(j * 1.047),
        0.13,
        0.06,
        0.14,
        j,
        true,
      );
    b.lobe(0xffab28, 0.04, 0.46, 0, 0.136, 0.085, 0.14, 2, true);
  } else if (kind === 1) {
    b.rod(0xffedcb, [0, 0, 0], [0, 0.36, 0], 0.095, 0.062);
    b.lobe(
      map === "glow" ? 0x5bffe8 : 0xe73524,
      0,
      0.37,
      0,
      0.56,
      0.35,
      0.56,
      0,
    );
    for (let j = 0; j < 6; j++)
      b.lobe(
        0xffefd1,
        0.17 * Math.cos(j),
        0.49,
        0.17 * Math.sin(j),
        0.073,
        0.058,
        0.067,
        j,
        true,
      );
  } else if (kind === 2) {
    for (let j = 0; j < 8; j++) {
      const x = Math.sin(j * 2.4),
        z = Math.cos(j * 2.4);
      b.rod(0x5b9439, [0, 0, 0], [0.54 * x, 0.29, z * 0.54], 0.045, 0.005);
      for (let s = 1; s <= 3; s++)
        b.lobe(
          s === 3 ? 0x99ce45 : 0x4f9328,
          s * 0.126 * x,
          0.09 * s,
          s * 0.126 * z,
          0.334 - 0.04 * s,
          0.078,
          0.242,
          s,
          true,
        );
    }
  }
  const plant = b.mesh();
  plant.material.userData.sprig = [0.16, 0.042, 0.21, 0.095][kind];
  return plant;
}
export function undergrowth(map: MapId, atlas: T.Texture) {
  const random = seeded(725),
    group = new T.Group(),
    sites: { x: number; z: number; k: number; matrix: T.Matrix4 }[] = [];
  const batches = Array.from({ length: 4 }, (_, k) => {
    const m = bloom(k, map, atlas),
      b = new T.InstancedMesh(m.geometry, m.material, 1000);
    b.frustumCulled = false;
    b.instanceMatrix.setUsage(T.DynamicDrawUsage);
    group.add(b);
    return b;
  });
  function plant(x: number, z: number, k: number) {
    if (
      inside({ x, z }, 0.55) ||
      water({ x, z }, map) ||
      icy({ x, z }, map) ||
      pathDistance(x, z, map) < 0
    )
      return;
    const size = 0.67 + 0.58 * random();
    sites.push({
      x,
      z,
      k,
      matrix: new T.Matrix4()
        .makeScale(size, size, size)
        .setPosition(x, relief({ x, z }, map), z),
    });
  }
  for (
    let i = 0;
    i <
    (map === "canyon"
      ? 140
      : map === "snow"
        ? 220
        : map === "mangrove"
          ? 520
          : 880);
    i++
  )
    plant(
      random() * 80 - 40,
      random() * 80 - 40,
      i % 9 === 0 ? 1 : i % 5 === 0 ? 2 : 0,
    );
  obstacles[map].forEach((p, i) => {
    if (i % 3 === 0) plant(p.x + 1.08, p.z - 0.39, 3);
  });
  for (const p of lakes[map])
    for (let i = 0; i < 13; i++)
      plant(
        p.x + (p.rx + 0.52) * Math.cos(i * 2.4),
        p.z + (p.rz + 0.6) * Math.sin(i * 2.4),
        i % 2 ? 2 : 3,
      );
  const grid = chunks(sites);
  return {
    group,
    update(camera: T.Camera, view: Volume, tier: Tier) {
      for (const b of batches) b.count = 0;
      for (const cell of grid) {
        if (!view.seen(cell.x, 0, cell.z, 9)) continue;
        for (const p of cell.items) {
          if (
            Math.hypot(camera.position.x - p.x, camera.position.z - p.z) >
            (p.k === 3 ? 35 : tier === "low" ? 14 : tier === "medium" ? 21 : 26)
          )
            continue;
          const b = batches[p.k];
          b.setMatrixAt(b.count++, p.matrix);
        }
      }
      for (const b of batches) {
        b.visible = b.count > 0;
        if (b.count) b.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
