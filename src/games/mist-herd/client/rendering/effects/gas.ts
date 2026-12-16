import * as T from "three";
import type { View } from "../../../logic/rules";
import type { deer } from "../characters/deer/body";
import { shapes } from "../shapes";

export function gasTrails(root: T.Group) {
  const puff = shapes(true);
  puff.gem(0xb6d95c, 0, 0, 0, 0.7, 0.53, 0.6);
  puff.gem(0xe0ef93, 0.19, 0.09, 0, 0.37, 0.38, 0.43);
  puff.gem(0x9ac34b, -0.23, -0.04, 0.04, 0.44, 0.35, 0.41);
  puff.gem(0xecffac, -0.36, 0.26, 0.1, 0.13, 0.13, 0.13);
  const template = puff.mesh();
  template.material.transparent = true;
  template.material.depthWrite = false;
  const trails = Array.from({ length: 9 }, () =>
    Array.from({ length: 6 }, () => {
      const cloud = template.clone();
      cloud.material = template.material.clone();
      cloud.visible = false;
      root.add(cloud);
      return { cloud, origin: new T.Vector3() };
    }),
  );
  return (v: View, herd: ReturnType<typeof deer>[]) => {
    trails.forEach((trail, i) => {
      const actor = v.actors[i + v.hunters];
      const active = actor?.alive && !actor.spirit && actor.boost > 0;
      trail.forEach(({ cloud, origin }, j) => {
        const age = active ? 0.9 - actor.boost - j * 0.06 : -1;
        if (age < 0 || age >= 0.59) {
          cloud.visible = false;
          return;
        }
        if (!cloud.visible) {
          origin.setFromMatrixPosition(herd[i].tail.matrixWorld);
          cloud.rotation.y = herd[i].root.rotation.y;
          cloud.visible = true;
        }
        const u = age / 0.59;
        cloud.position.copy(origin);
        cloud.translateZ(0.26 + u * 1.08);
        cloud.translateX(Math.sin(j * 4) * u * 0.54);
        cloud.position.y += 0.56 * u * u - 0.17;
        // A big first puff at takeoff, followed by a tapering trail.
        cloud.scale.setScalar(
          (0.76 + 1.65 * Math.sqrt(u)) * (1.22 - 0.095 * j),
        );
        cloud.material.opacity = 0.84 * (1 - u) ** 1.55;
      });
    });
  };
}
