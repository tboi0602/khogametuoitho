import * as T from "three";
import { shapes } from "../../shapes";
import { sprays } from "./foliage";

export function shrub(
  atlas: T.Texture,
  fruit: true,
): {
  leaves: T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>;
  red: T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>;
};
export function shrub(
  atlas: T.Texture,
  fruit: false,
  snow: boolean,
): { leaves: T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>; red: null };
export function shrub(atlas: T.Texture, fruit: boolean, snow = false) {
  const stem = shapes(true),
    foliage = sprays(atlas);
  const berries = shapes(true);
  const count = fruit ? 7 : 4;
  for (let i = 0; i < count; i++) {
    const angle = i * 2.4,
      radius = 0.48 + 0.12 * Math.sin(i * 4.4);
    const tip = new T.Vector3(
      Math.cos(angle) * radius,
      0.53 + 0.12 * Math.sin(i * 3.7),
      Math.sin(angle) * radius,
    );
    stem.rod(0x655231, [0, 0.01, 0], tip.toArray(), 0.034, 0.012);
    foliage.fan(
      new T.Vector3(0, 0.03, 0),
      angle,
      0.99,
      0.36,
      0.94,
      snow ? 0xdbecee : 0x45882f,
      2,
    );
    foliage.fan(
      tip.clone().multiplyScalar(0.29),
      angle + 0.6,
      0.32,
      0.78,
      0.89,
      snow ? 0xd6edff : 0x408438,
      2,
    );
    for (let k = -1; k <= 1; k++) {
      foliage.fan(
        tip.clone().multiplyScalar(0.64),
        angle + 0.94 * k,
        0.49 + 0.2 * Math.cos(i + k),
        0.48 + 0.13 * k,
        0.78,
        snow ? 0xd8ecee : [0x469442, 0x70b733, 0x32743b][(i + k + 1) % 3],
        2,
      );
    }
    if (fruit) {
      const x = tip.x * 1.24,
        z = tip.z * 1.24;
      const y = tip.y + 0.22;
      berries.lobe(0xff351b, x, y, z, 0.23, 0.25, 0.23, i);
      if (i % 2 === 0)
        berries.lobe(
          0xe41d23,
          x - 0.135 * Math.sin(angle),
          y - 0.105,
          z + 0.135 * Math.cos(angle),
          0.196,
          0.215,
          0.196,
          i + 2,
          true,
        );
    }
  }
  const leaves = foliage.finish(stem.mesh());
  leaves.material.userData.sprig = 0.055;
  if (!fruit) {
    leaves.geometry.scale(0.84, 0.74, 0.84);
    return { leaves, red: null };
  }
  const red = berries.mesh();
  red.material.userData.sprig = 0.055;
  return { leaves, red };
}
