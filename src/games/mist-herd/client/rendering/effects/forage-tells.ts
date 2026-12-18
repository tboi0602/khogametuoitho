import * as T from "three";
import { forage } from "../../../logic/forest";
import type { View } from "../../../logic/rules";
import { elevation } from "../../../logic/water";

type Particle = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rot: number;
  spin: number;
  born: number;
  life: number;
  scale: number;
};

const MAX_LEAVES = 72;
const MAX_BERRIES = 36;

// Spawns rustling green leaves and falling red berry droplets for ~2.6s when a bush is eaten.
export function forageTells(root: T.Group) {
  const leafMesh = new T.InstancedMesh(
    new T.PlaneGeometry(0.16, 0.1),
    new T.MeshLambertMaterial({
      color: 0x5ca84f,
      side: T.DoubleSide,
    }),
    MAX_LEAVES,
  );
  const berryMesh = new T.InstancedMesh(
    new T.IcosahedronGeometry(0.055, 1),
    new T.MeshLambertMaterial({ color: 0xd93535 }),
    MAX_BERRIES,
  );
  leafMesh.frustumCulled = berryMesh.frustumCulled = false;
  leafMesh.count = berryMesh.count = 0;
  root.add(leafMesh, berryMesh);

  const leaves: Particle[] = [];
  const berries: Particle[] = [];
  const dummy = new T.Object3D();
  let prevBerries: boolean[] | undefined;

  function spawn(x: number, y: number, z: number, t: number, seed: number) {
    for (let i = 0; i < 14; i++) {
      const a = seed * 1.7 + i * 0.91;
      const spd = 0.55 + ((i * 37) % 10) * 0.08;
      if (leaves.length >= MAX_LEAVES) leaves.shift();
      leaves.push({
        x: x + Math.cos(a) * 0.35,
        y: y + 0.52 + ((i * 19) % 10) * 0.04,
        z: z + Math.sin(a) * 0.35,
        vx: Math.cos(a) * spd,
        vy: 1.05 + ((i * 23) % 10) * 0.12,
        vz: Math.sin(a) * spd,
        rot: a,
        spin: (i % 2 ? 1 : -1) * (3.5 + (i % 4)),
        born: t + (i % 4) * 0.18,
        life: 2.3 + (i % 3) * 0.25,
        scale: 0.85 + (i % 4) * 0.18,
      });
    }
    for (let i = 0; i < 7; i++) {
      const a = seed * 2.3 + i * 1.13;
      const spd = 0.45 + ((i * 29) % 10) * 0.07;
      if (berries.length >= MAX_BERRIES) berries.shift();
      berries.push({
        x: x + Math.cos(a) * 0.24,
        y: y + 0.58 + (i % 3) * 0.1,
        z: z + Math.sin(a) * 0.24,
        vx: Math.cos(a) * spd,
        vy: 1.35 + (i % 4) * 0.18,
        vz: Math.sin(a) * spd,
        rot: a,
        spin: 4,
        born: t + (i % 3) * 0.12,
        life: 2.4,
        scale: 0.9 + (i % 3) * 0.16,
      });
    }
  }

  function stepPool(
    pool: Particle[],
    mesh: T.InstancedMesh,
    t: number,
    gravity: number,
    flutter: boolean,
  ) {
    let n = 0;
    for (let i = pool.length - 1; i >= 0; i--) {
      const p = pool[i];
      const age = t - p.born;
      if (age < 0) continue;
      if (age > p.life) {
        pool.splice(i, 1);
        continue;
      }
      const u = age / p.life;
      const fade = 1 - Math.max(0, (u - 0.72) / 0.28);
      const sway = flutter ? Math.sin(age * 6.5 + p.rot) * 0.18 : 0;
      const px = p.x + p.vx * age * (flutter ? 0.65 : 0.85) + sway;
      const pz = p.z + p.vz * age * (flutter ? 0.65 : 0.85) - sway * 0.6;
      const py = Math.max(
        p.y - 0.5,
        p.y + p.vy * age - 0.5 * gravity * age * age,
      );
      dummy.position.set(px, py, pz);
      dummy.rotation.set(
        p.rot + age * p.spin,
        p.rot * 0.7 + age * p.spin * 0.8,
        0,
      );
      dummy.scale.setScalar(p.scale * fade);
      dummy.updateMatrix();
      mesh.setMatrixAt(n++, dummy.matrix);
    }
    mesh.count = n;
    if (n > 0) mesh.instanceMatrix.needsUpdate = true;
  }

  return (v: View, t: number) => {
    if (prevBerries && prevBerries.length === v.berries.length) {
      const bushes = forage[v.map];
      for (let i = 0; i < v.berries.length; i++) {
        if (prevBerries[i] && !v.berries[i] && bushes[i]) {
          const b = bushes[i];
          spawn(b.x, elevation(b, v.map), b.z, t, i + 1);
        }
      }
    }
    prevBerries = v.berries.slice();
    stepPool(leaves, leafMesh, t, 1.35, true);
    stepPool(berries, berryMesh, t, 4.4, false);
  };
}
