import * as T from "three";
import { sprays } from "../foliage";
import { shapes } from "../../../shapes";
import { trunk } from "./trunk";
import type { MapId } from "../../../../../logic/maps";
export function oak(
  map: MapId,
  k: number,
  far: boolean,
  birch: boolean,
  atlas: T.Texture,
) {
  const b = shapes(true),
    h = 5.3 + k * 0.43;
  const palette =
    map === "bloom"
      ? [0xb54365, 0xf27b97, 0xffb1b2]
      : map === "glow"
        ? [0x183e68, 0x34759c, 0x5eead9]
        : [
            [0x245736, 0x469337, 0x9aca42],
            [0x194e3a, 0x3d893e, 0x88bb36],
            [0x435f21, 0x91ad25, 0xf1bd39],
          ][k];
  const bark = birch ? 0xece5d7 : map === "glow" ? 0x654652 : 0x824627;
  b.coloredPart(trunk(h, bark, birch, k, far));
  const crown = sprays(atlas);
  const tile = map === "bloom" ? 1 : 0;
  const count = far ? 6 : 9;
  for (let j = 0; j < count; j++) {
    const a = j * 2.4 + k,
      dx = Math.cos(a),
      dz = Math.sin(a);
    const level = j / count;
    const reach = 1.96 - 1.26 * level + 0.22 * Math.sin(j * 4);
    const base = h - 2.17 + level * 2.46;
    const elbow = new T.Vector3(
      dx * reach * 0.54,
      base + 0.91,
      dz * reach * 0.54,
    );
    const tip = new T.Vector3(
      dx * reach,
      base + 1.37 + 0.23 * Math.sin(a),
      dz * reach,
    );
    if (far) {
      if (j < 3) b.rod(bark, [0, base, 0], tip.toArray(), 0.18, 0.056);
      else tip.set(0, h - 0.17 * (5 - j), 0);
    } else {
      b.rod(bark, [0, base, 0], elbow.toArray(), 0.218, 0.128);
      b.rod(bark, elbow.toArray(), tip.toArray(), 0.131, 0.054);
      const fork = new T.Vector3(
        tip.x - 0.82 * dz,
        tip.y + 0.38,
        tip.z + 0.82 * dx,
      );
      b.rod(bark, elbow.toArray(), fork.toArray(), 0.101, 0.036);
      crown.fan(fork, a + 0.83, 0.96, 1.37, 1.89, palette[1], tile);
    }
    for (let m = 0; m < (far ? 6 : 11); m++) {
      const direction = a + m * 2.4;
      const spread = far ? 2.85 : 2.23;
      crown.fan(
        tip,
        direction,
        m % 3 === 0
          ? 0.61 + 0.32 * Math.sin(j * 2 + m)
          : 1.43 + 0.73 * Math.sin(m * 3.5 + j),
        spread * (0.61 + 0.36 * Math.cos(m * 2.1)),
        spread * (0.94 + 0.19 * Math.cos(a + m)),
        palette[Math.min(2, Math.floor(level * 1.86 + (m % 3) * 0.48))],
        tile,
      );
    }
  }
  const mesh = crown.finish(b.mesh());
  mesh.material.userData.leaves = true;
  return mesh;
}
