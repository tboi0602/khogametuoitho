import * as T from "three";
import { doorway } from "../../../logic/forest";
import type { View } from "../../../logic/rules";
import type { Tier } from "../quality/tiers";

const MAX_CHIPS = 20;

// Fixed-pool splinter bursts when a demon strikes or shatters the cabin barricade.
// Hidden (0 draw calls) when idle and disabled on low quality.
export function barricadeSplinters(root: T.Group) {
  const mesh = new T.InstancedMesh(
    new T.BoxGeometry(0.18, 0.048, 0.048),
    new T.MeshLambertMaterial({ color: 0x995833 }),
    MAX_CHIPS,
  );
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.count = 0;
  root.add(mesh);

  const px = new Float32Array(MAX_CHIPS);
  const py = new Float32Array(MAX_CHIPS);
  const pz = new Float32Array(MAX_CHIPS);
  const vx = new Float32Array(MAX_CHIPS);
  const vy = new Float32Array(MAX_CHIPS);
  const vz = new Float32Array(MAX_CHIPS);
  const born = new Float32Array(MAX_CHIPS).fill(-10);
  const life = new Float32Array(MAX_CHIPS).fill(0.01);
  const rot = new Float32Array(MAX_CHIPS);

  const dummy = new T.Object3D();
  let cursor = 0;
  let prevHit = -1;
  let prevHp = 0;

  function burst(t: number, count: number, power: number) {
    for (let i = 0; i < count; i++) {
      const slot = cursor++ % MAX_CHIPS;
      const a = i * 1.37 + t * 5.1;
      const spread = (0.7 + ((i * 19) % 10) * 0.14) * power;
      px[slot] = doorway.x + ((i % 7) - 3) * 0.28;
      py[slot] = 1.05 + (i % 5) * 0.28;
      pz[slot] = doorway.z - 0.16;
      vx[slot] = Math.cos(a) * spread * 1.4;
      vy[slot] = 1.4 + ((i * 23) % 10) * 0.22 * power;
      vz[slot] = -(0.6 + Math.abs(Math.sin(a)) * 1.8) * spread;
      born[slot] = t;
      life[slot] = 0.65 + (i % 4) * 0.14;
      rot[slot] = a;
    }
  }

  return (v: View, t: number, tier: Tier) => {
    const hit = v.barricade.hit;
    const hp = v.barricade.hp;
    if (prevHit >= 0 && hit !== prevHit && hp < prevHp && tier !== "low") {
      burst(t, hp === 0 ? 18 : 9, hp === 0 ? 1.45 : 1);
    }
    prevHit = hit;
    prevHp = hp;

    let active = 0;
    for (let i = 0; i < MAX_CHIPS; i++) {
      const age = t - born[i];
      if (age < 0 || age >= life[i]) continue;
      const u = age / life[i];
      const scale = 1 - Math.max(0, (u - 0.65) / 0.35);
      dummy.position.set(
        px[i] + vx[i] * age,
        Math.max(0.05, py[i] + vy[i] * age - 4.8 * age * age),
        pz[i] + vz[i] * age,
      );
      dummy.rotation.set(rot[i] + age * 8, rot[i] * 0.7 + age * 6, age * 5);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(active++, dummy.matrix);
    }
    mesh.count = active;
    mesh.visible = active > 0;
    if (active > 0) mesh.instanceMatrix.needsUpdate = true;
  };
}
