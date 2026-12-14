import * as T from "three";
import {
  localBones,
  dollScale,
  bones,
  type Body,
} from "../../../../logic/doll";
// Sculpt raised arms separately. Rotating the fused armpit stretches the torso.
export function runningRig(sprint: boolean) {
  const rig = localBones(0);
  for (const b of rig)
    if (b.index === 3 || b.index === 5) {
      b.dx += Math.sign(b.x) * 0.026;
    } else if (b.index === 2 || b.index === 4) {
      b.dx = Math.sign(b.x) * (sprint ? 0.085 : 0.122);
      b.dy = sprint ? 0.093 : 0.277;
      b.dz = sprint ? -0.302 : -0.103;
    }
  return rig;
}

const swing = 0.53,
  footLift = 0.058,
  hipPivot = 0.4,
  ankle = 0.053;
const walkRig = runningRig(false),
  sprintRig = runningRig(true);
// Match the shadow capsules to the leg and arm endpoints on the animated mesh.
export function shadowRig(p: Body, weights?: number[]) {
  const rig = bones(p);
  if (!weights) return rig;
  const model = p.running ? sprintRig : walkRig;
  const yaw = (p.turn * Math.PI) / 2,
    c = dollScale * Math.cos(yaw),
    s = dollScale * Math.sin(yaw);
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
    rig[i].dy = dollScale * dy;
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
      const arm = Math.abs(x) > 0.125 && y > 0.34;
      const pivot = arm ? 0.67 : hipPivot;
      const weight = 1 - T.MathUtils.smoothstep(y, 0.25, 0.405);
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
    // At full extension both feet meet the ground. Lift only the
    // advancing foot as it passes the planted leg between contacts.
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
