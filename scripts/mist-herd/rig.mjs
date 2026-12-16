import * as T from "three";
import { uprightPose } from "./upright.mjs";

// Joint centers in Blender units, after turning the fawn toward game -Z.
export const scale = 0.52;
const joints = [
  ["Hips", null, 0, 2, 0.67],
  ["Spine", "Hips", 0, 2, 0.51],
  ["Neck", "Spine", 0, 2.24, -0.77],
  ["Head", "Neck", 0, 3.17, -0.94],
  ["Tail", "Hips", 0, 2.46, 1.22],
];
for (let i = 0; i < 4; i++) {
  const front = i < 2,
    x = (i % 2 ? 1 : -1) * (front ? 0.339 : 0.37);
  joints.push(
    ["Leg" + i, front ? "Spine" : "Hips", x, 1.97, front ? -0.84 : 0.55],
    ["Shin" + i, "Leg" + i, x, 1.14, front ? -0.82 : 0.77],
  );
}

export function skeleton() {
  const bones = new Map();
  for (const [name, parent, x, y, z] of joints) {
    const b = new T.Bone();
    b.name = name;
    b.position.set(x, y, z).multiplyScalar(scale);
    if (parent) {
      const p = bones.get(parent);
      b.position.sub(p.getWorldPosition(new T.Vector3()));
      p.add(b);
    }
    bones.set(name, b);
  }
  bones.get("Hips").updateMatrixWorld();
  return new T.Skeleton([...bones.values()]);
}

export function skin(name, head, x, y, z) {
  if (head) return [3, 3, 1, 0];
  if (name === "Brush") return [4, 4, 1, 0];
  const smooth = T.MathUtils.smoothstep;
  if (y < 1.98 && (Math.abs(x) > 0.13 || y < 1.5) && (z < -0.4 || z > 0.14)) {
    const front = z < 0;
    const i = (front ? 0 : 2) + (x > 0 ? 1 : 0);
    const leg = 5 + 2 * i;
    if (y < 1.42) {
      const t = smooth(y, 0.96, 1.39);
      return [leg, leg + 1, t, 1 - t];
    }
    const t = smooth(y, 1.44, 1.98);
    return [leg, front ? 1 : 0, 1 - t, t];
  }
  if (z < -0.51 && y > 2.17) {
    if (y > 2.88) {
      const t = smooth(y, 2.88, 3.18);
      return [2, 3, 1 - t, t];
    }
    const t = smooth(y, 2.17, 2.78) * smooth(-z, 0.51, 0.81);
    return [1, 2, 1 - t, t];
  }
  const t = smooth(z, -0.4, 0.54);
  return [1, 0, 1 - t, t];
}

// Clip time represents a full stride. The game drives vertical jump displacement.
export function animations() {
  return Object.entries({
    Idle: 3,
    Walk: 0.89,
    Run: 0.43,
    Dash: 0.7,
    Graze: 2.4,
    Jump: 0.7,
    Call: 1.1,
  }).map(([name, duration]) => {
    const tracks = [];
    const times = Array.from({ length: 25 }, (_, i) => (duration * i) / 24);
    const run = name === "Run",
      walk = name === "Walk",
      jump = name === "Jump";
    const graze = name === "Graze",
      call = name === "Call";
    const wave = (a) => Math.sin(a);
    const dash = name === "Dash";
    for (const [joint] of joints) {
      const values = times.flatMap((t) => {
        const a = (t / duration) * 2 * Math.PI;
        if (run || dash) return uprightPose(joint, a, dash).toArray();
        let x = 0,
          y = 0,
          z = 0;
        if (joint === "Tail") {
          y = 0.48 * wave(a * 2);
          x = 0.14 * wave(a) + 0.06;
        }
        if (joint === "Spine") x = graze ? -0.16 : 0.016 * wave(a);
        if (joint === "Neck")
          x = graze ? -2.27 + 0.045 * wave(a) : call ? 0.22 : 0.034 * wave(a);
        if (joint === "Head") {
          x = graze
            ? 0.94 + 0.055 * wave(3 * a)
            : call
              ? 0.24 + 0.08 * wave(3 * a)
              : 0.04 * wave(2 * a);
          y = 0.09 * wave(a);
        }
        if (/^(Leg|Shin)/.test(joint)) {
          const i = Number(joint.at(-1)),
            front = i < 2;
          const phase = a + [0, Math.PI, Math.PI, 0][i];
          const bend = Math.max(0, Math.cos(phase));
          if (joint.startsWith("Leg")) {
            if (walk) x = 0.31 * wave(phase) + (front ? 0.18 : -0.14) * bend;
            if (jump) x = (front ? 0.7 : -0.63) * (0.8 - 0.2 * Math.cos(a));
            if (graze && front) x = i === 0 ? 0.28 : -0.16;
          } else {
            if (walk) x = (front ? -0.84 : 0.61) * bend * 0.67;
            if (jump) x = (front ? -1.12 : 0.84) * (0.74 - 0.26 * Math.cos(a));
          }
        }
        return new T.Quaternion().setFromEuler(new T.Euler(x, y, z)).toArray();
      });
      tracks.push(
        new T.QuaternionKeyframeTrack(joint + ".quaternion", times, values),
      );
    }
    if (graze) {
      tracks.push(
        new T.VectorKeyframeTrack(
          "Neck.position",
          [0, duration],
          [
            0,
            0.24 * scale - 0.135,
            -1.28 * scale,
            0,
            0.24 * scale - 0.135,
            -1.28 * scale,
          ],
        ),
      );
    }
    return new T.AnimationClip(name, duration, tracks).optimize();
  });
}
