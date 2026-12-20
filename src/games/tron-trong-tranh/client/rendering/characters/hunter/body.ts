import { stride } from "../paper-doll/gait";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Eye } from "../../../../logic/sight";
import { sculpt } from "../paper-doll/surface";
import { localBones, type Bone } from "../../../../logic/doll";
import { paintRifle } from "./paint-rifle";

function bone(index: number, a: number[], b: number[], r: number): Bone {
  return { index, x: a[0], y: a[1], z: a[2], dx: b[0] - a[0], dy: b[1] - a[1], dz: b[2] - a[2], r };
}

// Standing or crouching: the right hand alone holds the rifle's grip. The left
// arm is a separate limb (below) so it can swing while walking.
const shoulderY = (pose: number) => (pose === 1 ? 0.471 : 0.668);
function carryPose(pose: number) {
  const rig = localBones(pose).filter((b) => b.index !== 2 && b.index !== 4);
  const y = shoulderY(pose);
  rig.push(
    bone(4, [0.12, y, 0], [0.208, y - 0.121, -0.119], 0.047),
    bone(4, [0.208, y - 0.121, -0.119], [0.174, y - 0.048, -0.185], 0.047),
  );
  return sculpt(pose, rig);
}

// Lying on the belly, propped on both elbows with the chest and head raised
// to look ahead; the rifle rests in both hands in front of the face.
export const proneGrip = { right: [0.07, 0.13, -0.44], left: [0.03, 0.13, -0.57] };
function proneRig() {
  const rig: Bone[] = [
    bone(0, [0, 0.27, -0.34], [0, 0.289, -0.345], 0.092),
    bone(1, [0, 0.2, -0.21], [0, 0.25, -0.3], 0.052),
  ];
  for (const s of [-1, 1]) {
    rig.push(bone(1, [s * 0.042, 0.1, 0.16], [s * 0.052, 0.18, -0.16], 0.076));
    rig.push(bone(s < 0 ? 3 : 5, [s * 0.061, 0.07, 0.16], [s * 0.09, 0.055, 0.52], 0.055));
    const arm = s < 0 ? 2 : 4,
      elbow = [s * 0.15, 0.05, s < 0 ? -0.32 : -0.3],
      hand = s < 0 ? proneGrip.left : proneGrip.right;
    rig.push(bone(arm, [s * 0.12, 0.17, -0.14], elbow, 0.046), bone(arm, elbow, hand, 0.043));
  }
  return sculpt(12, rig);
}

/** The free left arm: hangs from the shoulder pivot, slightly bent. */
function looseArm() {
  const part = (a: T.Vector3, b: T.Vector3, r: number) => {
    const g = new T.CapsuleGeometry(r, a.distanceTo(b), 6, 14);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
    return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  };
  const shoulder = new T.Vector3(0, 0, 0),
    elbow = new T.Vector3(-0.05, -0.15, 0.01),
    hand = new T.Vector3(-0.068, -0.282, -0.028);
  const g = mergeGeometries([part(shoulder, elbow, 0.047), part(elbow, hand, 0.044)]);
  g.computeVertexNormals();
  return g;
}

// One-handed: the muzzle points straight ahead, toed in a touch.
const carryYaw = 0.05;
const proneYaw = Math.atan2(proneGrip.right[0] - proneGrip.left[0], proneGrip.right[2] - proneGrip.left[2]);

export function hunter() {
  const group = new T.Group();
  const skin = new T.MeshStandardMaterial({ color: 0xf65941, roughness: 0.67 });
  const models = [carryPose(0), carryPose(1), proneRig()];
  const body = new T.Mesh(models[0], skin);
  body.castShadow = true;
  const walk = stride(body);
  const armGeometry = looseArm();
  const arm = new T.Mesh(armGeometry, skin);
  arm.castShadow = true;
  const shoulder = new T.Group();
  shoulder.add(arm);
  const visor = new T.Mesh(
    new T.SphereGeometry(1, 24, 12),
    new T.MeshStandardMaterial({ color: 0x1b3948, roughness: 0.18 }),
  );
  visor.scale.set(0.102, 0.047, 0.088);
  const toy = paintRifle();
  toy.scale.setScalar(0.78);
  toy.rotation.order = "YXZ";
  group.add(body, shoulder, visor, toy);
  group.scale.setScalar(1.29);
  let swing = 0,
    last = performance.now();
  return {
    group,
    dispose() {
      toy.userData.dispose?.();
      models.forEach((m) => m.dispose());
      armGeometry.dispose();
    },
    update(e: Eye) {
      group.position.set(e.x, e.y ?? 0, e.z);
      group.rotation.y = -e.yaw;
      const moving = walk(e, !e.crouch && !e.prone);
      const now = performance.now(),
        ease = 1 - Math.exp(-(now - last) / 90);
      last = now;
      if (e.prone) {
        body.geometry = models[2];
        shoulder.visible = false;
        visor.position.set(0, 0.282, -0.355);
        // Chin up: the face and the muzzle follow the aim.
        visor.rotation.x = Math.max(-0.3, Math.min(0.6, e.pitch * 0.6));
        toy.position.set(proneGrip.right[0], proneGrip.right[1], proneGrip.right[2]);
        toy.rotation.y = proneYaw;
        toy.rotation.x = Math.max(-0.25, Math.min(1.1, e.pitch * 0.9));
        return;
      }
      const offset = e.crouch ? -0.197 : 0;
      body.geometry = models[e.crouch ? 1 : 0];
      shoulder.visible = true;
      shoulder.position.set(-0.122, shoulderY(e.crouch ? 1 : 0), 0);
      // Swing opposite the right leg while walking; rest on the knee when crouched.
      const target = e.crouch ? 0.75 : moving ? Math.sin((e.steps ?? 0) * Math.PI) * 0.55 : 0;
      swing += (target - swing) * ease;
      shoulder.rotation.x = swing;
      visor.position.set(0, 0.902 + offset, -0.038);
      visor.rotation.x = 0;
      toy.position.set(0.174, 0.62 + offset, -0.185);
      toy.rotation.y = carryYaw;
      toy.rotation.x = e.pitch * 0.58;
    },
  };
}
