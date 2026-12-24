import * as T from "three";
import { HAND_LOCAL, PART_INDEX } from "../../../logic/ragdoll/anatomy";
import type { RacerView } from "../../../logic/rules";
import { readBody } from "../../../logic/snapshot";

const HANDS = [PART_INDEX.lowerArmL, PART_INDEX.lowerArmR];
const MAX = 8;

/**
 * A small glowing ring around every hand that is holding on (`grip` in the view), so players
 * can see at a glance who is grabbing what. It pops in when the grip starts.
 */
export function gripRings() {
  const geometry = new T.TorusGeometry(0.15, 0.022, 8, 28);
  const material = new T.MeshBasicMaterial({ color: "#fff3b0", transparent: true, opacity: 0.85, depthWrite: false });
  const mesh = new T.InstancedMesh(geometry, material, MAX);
  mesh.frustumCulled = false;
  mesh.count = 0;
  const since = new Map<string, number>();
  const o = new T.Object3D();
  const hand = new T.Vector3();
  const q = new T.Quaternion();

  return {
    mesh,
    update(racers: readonly RacerView[], time: number, camera: T.Camera) {
      let n = 0;
      const live = new Set<string>();
      for (const racer of racers) {
        racer.grip.forEach((on, k) => {
          const key = `${racer.id}:${k}`;
          if (!on) return;
          live.add(key);
          if (!since.has(key)) since.set(key, time);
          if (n >= MAX) return;
          const p = readBody(racer.b, HANDS[k]);
          q.set(p.qx, p.qy, p.qz, p.qw);
          hand.set(...HAND_LOCAL).applyQuaternion(q);
          hand.x += p.x; hand.y += p.y; hand.z += p.z;
          const age = time - since.get(key)!;
          const pop = age < 0.25 ? 1.6 - (age / 0.25) * 0.6 : 1 + Math.sin(time * 6) * 0.06;
          o.position.copy(hand);
          o.quaternion.copy(camera.quaternion);
          o.scale.setScalar(pop);
          o.updateMatrix();
          mesh.setMatrixAt(n++, o.matrix);
        });
      }
      for (const key of since.keys()) if (!live.has(key)) since.delete(key);
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      mesh.dispose();
    },
  };
}
