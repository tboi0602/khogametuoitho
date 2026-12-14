import * as T from "three";
import type { View } from "../../../logic/rules";
import { elevation } from "../../../logic/water";
export function hoofprints() {
  const shade = new T.InstancedMesh(
    new T.CircleGeometry(1, 12).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      color: 0x241525,
      transparent: true,
      opacity: 0.21,
      depthWrite: false,
    }),
    109,
  );
  const dust = new T.InstancedMesh(
    new T.IcosahedronGeometry(0.09),
    new T.MeshBasicMaterial({
      color: 0xffddab,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    }),
    96,
  );
  const matrix = new T.Matrix4(),
    next = new Float32Array(118),
    jump = new Float32Array(118);
  const trail = Array.from({ length: 96 }, () => ({ x: 0, z: 0, time: -1 }));
  let index = 0;
  const group = new T.Group();
  group.add(shade, dust);
  shade.frustumCulled = dust.frustumCulled = false;
  return {
    group,
    update(v: View, t: number, camera: T.Camera) {
      shade.count = dust.count = 0;
      for (let i = v.hunters; i < v.actors.length; i++) {
        const a = v.actors[i];
        if (!a.alive) continue;
        const d = Math.hypot(camera.position.x - a.x, camera.position.z - a.z);
        if (d > 45 || elevation(a, v.map) !== 0) continue;
        if (d > 17)
          shade.setMatrixAt(
            shade.count++,
            matrix.makeScale(0.53, 1, 0.76).setPosition(a.x, 0.021, a.z),
          );
        if (
          d < 19 &&
          ((jump[i] > 0 && !a.jump) || (a.running && !a.jump && t >= next[i]))
        ) {
          next[i] = t + 0.16;
          for (let j = 0; j < 3; j++) {
            const p = trail[index++ % trail.length];
            p.x = a.x + 0.22 * Math.sin(index);
            p.z = a.z + 0.18 * Math.cos(index);
            p.time = t;
          }
        }
        jump[i] = a.jump;
      }
      for (let i = 0; i < trail.length; i++) {
        const p = trail[i],
          u = (t - p.time) * 2;
        if (u >= 1) continue;
        const r = 1.6 * (1 - u);
        dust.setMatrixAt(
          dust.count++,
          matrix
            .makeScale(r, r, r)
            .setPosition(p.x + u * 0.27, 0.13 + u * 0.38, p.z),
        );
      }
      dust.instanceMatrix.needsUpdate = shade.instanceMatrix.needsUpdate = true;
    },
  };
}
