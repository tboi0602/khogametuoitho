import * as T from "three";
import { BIND_JOINTS, LEG_SCALE, PART_INDEX, PARTS } from "../../../../logic/ragdoll/anatomy";

// These two pivots only affect the shoe mesh. Append them after the physical
// joints so network snapshots, body weights and grip indices remain unchanged.
const kneeY = BIND_JOINTS.find(([name]) => name === "shinL")![2][1];
const ankleY = 0.145;

export function createAnkles(bones: T.Bone[]) {
  const shins = [PART_INDEX.shinL, PART_INDEX.shinR];
  const thighs = [PART_INDEX.thighL, PART_INDEX.thighR];
  const ankles = shins.map((index) => {
    const ankle = new T.Bone();
    ankle.position.y = ankleY - kneeY;
    bones[index].add(ankle);
    return ankle;
  });
  const up = new T.Vector3(0, 1, 0),
    vertical = new T.Vector3();
  const inverse = new T.Quaternion(),
    correction = new T.Quaternion(),
    rest = new T.Quaternion();
  const hipOffset = new T.Vector3(),
    legUp = new T.Vector3(),
    delta = new T.Quaternion();
  const saved = [...thighs, ...shins].map(() => new T.Quaternion());
  const xAxis = new T.Vector3(1, 0, 0);

  // The rounded shoe extends past the shin capsule. When a bent leg rolls,
  // lift its knee to keep the sole near the bottom of that collider. Equal
  // and opposite rotations preserve shin direction and both segment lengths.
  function seatFoot(i: number, rotations: T.Quaternion[], targets: readonly T.Object3D[]) {
    const thigh = thighs[i],
      shin = shins[i],
      knee = bones[shin];
    const shape = PARTS[shin].shape;
    if (shape.kind !== "capsule") return;
    const hipY =
      targets[PART_INDEX.pelvis].position.y +
      hipOffset.copy(bones[thigh].position).applyQuaternion(rotations[PART_INDEX.pelvis]).y;
    legUp.copy(up).applyQuaternion(inverse.copy(rotations[thigh]).invert());
    // Only support the leg below the hip, with the knee bent forward.
    // Ease out instead of popping when a raised leg crosses a limit.
    const support =
      T.MathUtils.smoothstep(hipY - targets[shin].position.y, 0, 0.12) *
      T.MathUtils.smoothstep(vertical.y, 0, 0.22) *
      T.MathUtils.smoothstep(knee.quaternion.x, 0, 0.14) *
      T.MathUtils.smoothstep(Math.min(legUp.y, legUp.z), 0, 0.15);
    if (!support) return;
    const length = -knee.position.y * LEG_SCALE;
    const ankle = ankles[i];
    const ball = targets[shin];
    const floor =
      ball.position.y - shape.radius - shape.half * Math.abs(hipOffset.copy(up).applyQuaternion(ball.quaternion).y);
    const soleY = hipY - length * legUp.y + LEG_SCALE * (ankle.position.y * vertical.y - ankleY);
    const lift = floor - soleY;
    if (lift <= 0) return;
    const plane = Math.hypot(legUp.y, legUp.z);
    const tilt = Math.acos(Math.max(-1, (legUp.y - lift / length) / plane)) - Math.atan2(legUp.z, legUp.y);
    const bend = support * Math.min(tilt, 0.38, 2.4 - 2 * Math.asin(knee.quaternion.x));
    delta.setFromAxisAngle(xAxis, bend);
    knee.quaternion.multiply(delta);
    bones[thigh].quaternion.multiply(delta.invert());
  }
  return {
    ankles,
    // Apply the support correction once per frame, after the pose speed limits.
    reset() {
      for (let i = 0; i < 2; i++) {
        bones[thighs[i]].quaternion.copy(saved[i]);
        bones[shins[i]].quaternion.copy(saved[2 + i]);
      }
    },
    pose(rotations: T.Quaternion[], targets: readonly T.Object3D[], dt: number) {
      for (let i = 0; i < shins.length; i++) {
        saved[i].copy(bones[thighs[i]].quaternion);
        saved[i + 2].copy(bones[shins[i]].quaternion);
        const foot = ankles[i];
        vertical.copy(up).applyQuaternion(inverse.copy(rotations[shins[i]]).invert());
        // Level the sole as the leg loads. Fade out as the shin becomes
        // horizontal to let the toes swing through a jump or tumble.
        const load = T.MathUtils.smoothstep(vertical.y, -0.3, 0.22);
        correction.setFromUnitVectors(up, vertical);
        const angle = rest.angleTo(correction);
        correction.slerp(rest, 1 - load * Math.min(1, 1.08 / Math.max(angle, 1e-6)));
        if (dt > 0) foot.quaternion.rotateTowards(correction, Math.min(dt, 0.05) * 14);
        else foot.quaternion.copy(correction);
        // Bring the heel into the cuff as the ankle flexes.
        foot.position.y = ankleY - kneeY + 0.072 * (1 - vertical.y) * load;
        seatFoot(i, rotations, targets);
      }
    },
  };
}
