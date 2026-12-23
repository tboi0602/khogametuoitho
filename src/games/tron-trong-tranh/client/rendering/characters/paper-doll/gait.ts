import * as T from "three";
import {
  localBones,
  bodyScale,
  bones,
  type Body,
} from "../../../../logic/doll";

// Sculpt raised arms separately. In Meccha Chameleon, sprinting throws both
// chunky clay arms out into a joyful V/Y shape!
export function runningRig(sprint: boolean) {
  const rig = localBones(0).filter((b) => b.index !== 2 && b.index !== 4);
  for (const b of rig)
    if (b.index === 3 || b.index === 5) {
      b.dx += Math.sign(b.x) * 0.015;
    }
  // Clean single-capsule swung arms raised into V/Y shape during sprint
  for (const sign of [-1, 1]) {
    rig.push({
      index: sign < 0 ? 2 : 4,
      x: sign * 0.098,
      y: 0.678,
      z: 0,
      dx: sign * (sprint ? 0.22 : 0.14),
      dy: sprint ? 0.24 : 0.08,
      dz: sprint ? -0.14 : -0.16,
      r: 0.045,
    });
  }
  return rig;
}

const swing = 0.56,
  footLift = 0.062,
  hipPivot = 0.378,
  ankle = 0.048;
const walkRig = runningRig(false),
  sprintRig = runningRig(true);

// Match the shadow capsules to the leg and arm endpoints on the animated mesh.
export function shadowRig(p: Body, weights?: number[]) {
  const rig = bones(p);
  if (!weights) return rig;
  const model = p.running ? sprintRig : walkRig;
  const scale = bodyScale(p);
  const yaw = (p.turn * Math.PI) / 2,
    c = scale * Math.cos(yaw),
    s = scale * Math.sin(yaw);
  for (let i = 0; i < model.length; i++) {
    const b = model[i];
    if (b.index < 2) continue;
    let dy = b.dy,
      dz = b.dz;
    if (b.index === 3 || b.index === 5) {
      const amplitude = weights[1] - weights[0];
      dz += (ankle - hipPivot) * Math.sign(b.x) * Math.sin(swing) * amplitude;
      dy += footLift * weights[b.x < 0 ? 2 : 3];
    }
    rig[i].dx = c * b.dx + s * dz;
    rig[i].dy = scale * dy;
    rig[i].dz = c * dz - s * b.dx;
  }
  return rig;
}

// Relative morphs bend the same surface. Leg weights fade out at the hips.
export function attachStride(geometry: T.BufferGeometry) {
  const pos = geometry.attributes.position;
  const deltas = [-1, 1, -1, 1].map((direction, index) => {
    const delta = new T.BufferAttribute(new Float32Array(pos.count * 3), 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      const arm = Math.abs(x) > 0.11 && y > 0.31;
      const pivot = arm ? 0.678 : hipPivot;
      const weight = 1 - T.MathUtils.smoothstep(y, 0.24, 0.38);
      if (index >= 2) {
        if (!arm && Math.sign(x) === direction)
          delta.setY(i, weight * footLift);
        continue;
      }
      const angle = arm ? 0 : direction * Math.sign(x) * weight * swing;
      const c = Math.cos(angle),
        s = Math.sin(angle);
      delta.setXYZ(
        i,
        0,
        (y - ankle) * (c - 1) - z * s,
        (y - pivot) * s + z * (c - 1),
      );
    }
    return delta;
  });
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes.position = deltas;
}

export function stride(mesh: T.Mesh) {
  let previous = 0,
    last = -Infinity;
  return (p: { steps?: number }, active: boolean) => {
    const now = performance.now(),
      steps = p.steps ?? 0;
    if (active && steps > previous) last = now;
    previous = steps;
    const fade = active ? 1 - T.MathUtils.smoothstep(now - last, 65, 165) : 0;
    const amount = Math.sin(steps * Math.PI) * fade;
    const lift = Math.cos(steps * Math.PI) * fade;
    const weights = mesh.morphTargetInfluences;
    if (weights) {
      weights[0] = Math.max(0, -amount);
      weights[1] = Math.max(0, amount);
      weights[2] = Math.max(0, lift) ** 2;
      weights[3] = Math.max(0, -lift) ** 2;
    }
    return active && now - last < 155;
  };
}
