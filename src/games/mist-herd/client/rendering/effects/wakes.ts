import * as T from "three";
import { elevation } from "../../../logic/water";
import type { View } from "../../../logic/rules";

// Fixed-size pools for the entire herd, two draws even in crowded water.
export function wakes() {
  const group = new T.Group(),
    mat = new T.MeshBasicMaterial({
      color: 0xd5ffff,
      transparent: true,
      opacity: 0.69,
      depthWrite: false,
      side: T.DoubleSide,
    });
  const rings = new T.InstancedMesh(
    new T.RingGeometry(0.94, 1, 28).rotateX(-Math.PI / 2),
    mat,
    48,
  );
  const drops = new T.InstancedMesh(new T.IcosahedronGeometry(0.047), mat, 240);
  for (const m of [rings, drops]) {
    m.frustumCulled = false;
    m.renderOrder = 3;
    group.add(m);
  }
  const last = new Map<number, number>(),
    matrix = new T.Matrix4();
  const pool = Array.from({ length: 48 }, () => ({ x: 0, z: 0, time: -10 }));
  let next = 0;
  function update(v: View, t: number) {
    v.actors.forEach((a, i) => {
      if (
        !a.alive ||
        Math.abs(a.x - v.actors[v.me].x) > 32 ||
        Math.abs(a.z - v.actors[v.me].z) > 32
      )
        return;
      if (elevation(a, v.map) > -0.05 || 4 * a.jump * (1 - a.jump) > 0.35) {
        last.delete(i);
        return;
      }
      const before = last.get(i);
      if (
        before !== undefined &&
        (!a.moving || t - before < (a.running ? 0.19 : 0.33))
      )
        return;
      last.set(i, t);
      Object.assign(pool[next++ % pool.length], { x: a.x, z: a.z, time: t });
    });
    rings.count = drops.count = 0;
    for (const { x, z, time } of pool) {
      const u = (t - time) / 0.79;
      if (u < 0 || u >= 1) continue;
      const r = 0.16 + u * 0.85;
      rings.setMatrixAt(
        rings.count++,
        matrix.makeScale(r, 1, r).setPosition(x, 0.069 - u ** 4 * 0.1, z),
      );
      if (u > 0.46) continue;
      for (let j = 0; j < 5; j++) {
        const a = 1.257 * j + time;
        drops.setMatrixAt(
          drops.count++,
          matrix
            .makeScale(0.7, 1.7, 0.7)
            .setPosition(
              x + r * Math.cos(a),
              0.07 + u * (0.46 - u) * (4 + j),
              z + r * Math.sin(a),
            ),
        );
      }
    }
    rings.instanceMatrix.needsUpdate = drops.instanceMatrix.needsUpdate = true;
  }
  return { group, update };
}
