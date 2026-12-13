import * as T from "three";
import type { View } from "../../../logic/rules";
import { elevation } from "../../../logic/water";
// One pool for simultaneous contact flashes. Use only confirmed snapshot events.
export function contactLight(root: T.Group) {
  const pool = Array.from({ length: 12 }, () => ({ x: 0, y: 0, z: 0, t: -2 }));
  const mesh = new T.InstancedMesh(
    new T.IcosahedronGeometry(0.031),
    new T.MeshBasicMaterial({
      color: 0xffbe56,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
    pool.length * 10,
  );
  mesh.frustumCulled = false;
  root.add(mesh);
  const matrix = new T.Matrix4();
  let latest = -1,
    lastHit = -1,
    cursor = 0;
  const alive = new Uint8Array(118);
  function flash(x: number, y: number, z: number, t: number) {
    const p = pool[cursor++ % pool.length];
    p.x = x;
    p.y = y;
    p.z = z;
    p.t = t;
  }
  return (v: View, t: number) => {
    for (const m of v.marks)
      if (m.id > latest) {
        if (lastHit !== -1) flash(m.x, m.y, m.z, t);
        latest = m.id;
      }
    for (let i = v.hunters; i < v.actors.length; i++) {
      const a = v.actors[i];
      if (lastHit >= 0 && lastHit !== v.hit && alive[i] && !a.alive)
        flash(a.x, elevation(a, v.map) + 1.15, a.z, t);
      alive[i] = Number(a.alive);
    }
    lastHit = v.hit;
    mesh.count = 0;
    for (const p of pool) {
      const u = (t - p.t) / 0.37;
      if (u >= 1) continue;
      for (let j = 0; j < 10; j++) {
        const s = (1 - u) * (j === 0 ? 6 : 1),
          r = 0.53 * u;
        mesh.setMatrixAt(
          mesh.count++,
          matrix
            .makeScale(s, s * 1.78, s)
            .setPosition(
              p.x + r * Math.cos(j * 2.4),
              p.y + u * (0.3 + 0.73 * Math.sin(j)) - 0.54 * u * u,
              p.z + r * Math.sin(j * 2.4),
            ),
        );
      }
    }
    mesh.visible = mesh.count > 0;
    if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
  };
}
