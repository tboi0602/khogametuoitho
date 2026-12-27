import * as T from "three";
import { HAND_LOCAL, PART_INDEX } from "../../../../../logic/ragdoll/anatomy";
import { readBody } from "../../../../../logic/snapshot";
import type { SoloView } from "../../../../../logic/solo/snapshot";
import { fruitAt, type Garden } from "../../../../../logic/solo/maps/orchard";
import { solidShapes } from "../../../solid-shapes";

// One batch per variety, including fruit on branches, in hands and on the ground.
function mango(gold: boolean, count: number) {
  const s = solidShapes();
  s.add(new T.IcosahedronGeometry(1, 1).scale(0.23, 0.34, 0.21).rotateZ(0.32), (h) =>
    gold ? (h > 0 ? "#ffe744" : "#ff980c") : h > 0.09 ? "#c2d735" : "#ffba29",
  );
  s.add(new T.SphereGeometry(1, 6, 4).scale(0.11, 0.24, 0.065).rotateZ(-1), "#73bf3c", 0.19, 0.33);
  if (gold) s.add(new T.SphereGeometry(1, 5, 3).scale(0.085, 0.19, 0.085), "#fff5ae", -0.29, 0.22);
  const model = s.mesh();
  model.material.emissive.set(gold ? "#f28507" : "#854f07");
  model.material.emissiveIntensity = 0.68;
  const instances = new T.InstancedMesh(model.geometry, model.material, count);
  instances.frustumCulled = false;
  instances.castShadow = true;
  instances.instanceMatrix.setUsage(T.DynamicDrawUsage);
  return instances;
}

export function fruitClusters(garden: Garden) {
  const group = new T.Group();
  const branches = garden.trees.flatMap((tree) =>
    Array.from({ length: 4 }, (_, i) => ({ ...fruitAt(tree, i), gold: tree.gold })),
  );
  const normal = mango(false, branches.length),
    gold = mango(true, branches.length);
  const stems = new T.InstancedMesh(
    new T.CylinderGeometry(0.022, 0.016, 2.52, 5, 1, true),
    new T.MeshLambertMaterial({ color: "#5f8032" }),
    branches.length,
  );
  group.add(normal, gold, stems);
  stems.frustumCulled = false;
  const pose = new T.Object3D();
  const rotation = new T.Quaternion();
  function place(mesh: T.InstancedMesh, scale: number, tilt: number) {
    pose.scale.setScalar(scale);
    pose.rotation.set(0, 0, tilt);
    pose.updateMatrix();
    mesh.setMatrixAt(mesh.count++, pose.matrix);
  }
  return {
    group,
    sync(g: NonNullable<SoloView["orchard"]>, fighters: SoloView["fighters"], time: number, seconds: number, sway: Float32Array) {
      normal.count = gold.count = stems.count = 0;
      branches.forEach((a, i) => {
        if (!(g.stock[i >> 2] & (1 << i % 4))) return;
        const dx = sway[i >> 2];
        pose.position.set(a.x + dx * 0.4, a.y, a.z);
        place(a.gold ? gold : normal, 1, 0.08 * Math.sin(time * 2.8 + i) - dx * 0.36);
        pose.position.x += dx * 0.3;
        pose.position.y += 1.56;
        place(stems, 1, -dx * 0.21);
      });
      for (const [x, y, z, value, at] of g.loose) {
        const age = Math.max(0, seconds - at / 100);
        const lift =
          age < 0.27 ? 0.36 - 4.9 * age * age : age < 0.5 ? 0.065 * Math.sin(((age - 0.27) * Math.PI) / 0.23) : 0;
        pose.position.set(x / 100, y / 100 + lift, z / 100);
        place(value === 3 ? gold : normal, 0.88, Math.min(1.24, 0.3 + age * 3));
      }
      for (const f of fighters) {
        if (!f.b.length || !f.fruit) continue;
        f.fruit.forEach((value, i) => {
          if (!value) return;
          const p = readBody(f.b, i === 0 ? PART_INDEX.lowerArmL : PART_INDEX.lowerArmR);
          rotation.set(p.qx, p.qy, p.qz, p.qw);
          pose.position
            .set(0, HAND_LOCAL[1] - 0.124, 0)
            .applyQuaternion(rotation)
            .add(p);
          place(value === 3 ? gold : normal, 0.83, i ? 0.35 : -0.35);
        });
      }
      for (const mesh of [normal, gold, stems]) mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
