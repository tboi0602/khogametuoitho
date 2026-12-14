import { stride } from "../paper-doll/gait";
import * as T from "three";
import type { Eye } from "../../../../logic/sight";
import { sculpt } from "../paper-doll/surface";
import { localBones } from "../../../../logic/doll";

function carryPose(pose: number) {
  const rig = localBones(pose).filter((b) => b.index !== 2 && b.index !== 4);
  const y = pose === 1 ? 0.471 : 0.668;
  for (const side of [-1, 1]) {
    const index = side < 0 ? 2 : 4;
    const elbow = side < 0 ? -0.042 : 0.208;
    const hand = side < 0 ? 0.082 : 0.174;
    const z = side < 0 ? -0.315 : -0.185;
    rig.push(
      {
        index,
        x: side * 0.12,
        y,
        z: 0,
        dx: elbow - side * 0.12,
        dy: -0.121,
        dz: -0.119,
        r: 0.047,
      },
      {
        index,
        x: elbow,
        y: y - 0.121,
        z: -0.119,
        dx: hand - elbow,
        dy: 0.073,
        dz: z + 0.119,
        r: 0.047,
      },
    );
  }
  return sculpt(pose, rig);
}

import { paintBlaster } from "./paint-blaster";

export function hunter() {
  const group = new T.Group();
  const skin = new T.MeshStandardMaterial({ color: 0xf65941, roughness: 0.67 });
  const models = [carryPose(0), carryPose(1), sculpt(12)];
  const body = new T.Mesh(models[0], skin);
  body.castShadow = true;
  const walk = stride(body);
  const visor = new T.Mesh(
    new T.SphereGeometry(1, 24, 12),
    new T.MeshStandardMaterial({ color: 0x1b3948, roughness: 0.18 }),
  );
  visor.scale.set(0.102, 0.047, 0.088);
  const toy = paintBlaster();
  group.add(body, visor, toy);
  group.scale.setScalar(1.29);
  return {
    group,
    dispose() {
      models.forEach((m) => m.dispose());
    },
    update(e: Eye) {
      group.position.set(e.x, e.y ?? 0, e.z);
      group.rotation.y = -e.yaw;
      const offset = e.crouch ? -0.197 : 0;
      walk(e, !e.crouch && !e.prone);
      body.rotation.y = e.prone ? Math.PI : 0;
      if (e.prone) {
        body.geometry = models[2];
        visor.position.set(0, 0.143, -0.455);
        toy.position.set(0.15, 0.135, -0.48);
        toy.rotation.x = e.pitch * 0.58;
        return;
      }
      body.geometry = models[e.crouch ? 1 : 0];
      visor.position.set(0, 0.902 + offset, -0.038);
      toy.position.set(0.16, 0.705 + offset, -0.214);
      toy.rotation.x = e.pitch * 0.58;
    },
  };
}
