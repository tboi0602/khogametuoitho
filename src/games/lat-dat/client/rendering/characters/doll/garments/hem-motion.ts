import * as T from "three";

// Two damped springs, one on each side of the shirt. Measure motion at the
// sides instead of the centre so turning pulls the two panels in opposite
// directions. Everything stays local to the renderer, including the bones.
export function createHemMotion(hips: T.Bone) {
  const panels = [1, -1].map((side) => {
    const bone = new T.Bone();
    hips.add(bone);
    return {
      bone,
      anchor: new T.Vector3(side * 0.18, 0.12, 0.13),
      last: new T.Vector3(),
      velocity: new T.Vector3(),
      offset: new T.Vector3(),
      swing: new T.Vector3(),
    };
  });
  const position = new T.Vector3(), velocity = new T.Vector3();
  const inverse = new T.Quaternion(), rotation = new T.Quaternion();
  let ready = false;

  function update(dt: number, root: T.Object3D) {
    rotation.multiplyQuaternions(root.quaternion, hips.quaternion);
    inverse.copy(rotation).invert();
    const reset = !ready || dt <= 0 || dt > 0.1;
    for (const p of panels) {
      position.copy(p.anchor).applyQuaternion(hips.quaternion).add(hips.position).applyQuaternion(root.quaternion).add(root.position);
      if (reset || position.distanceToSquared(p.last) > 0.64) {
        p.offset.setScalar(0);
        p.swing.setScalar(0);
        p.velocity.setScalar(0);
      } else {
        velocity.subVectors(position, p.last).multiplyScalar(1 / dt).clampLength(0, 8);
        // Inertia at acceleration and landing, with light drag during a run.
        p.swing.addScaledVector(p.velocity, 0.1).addScaledVector(velocity, -0.1);
        p.velocity.copy(velocity);
        const steps = Math.ceil(dt * 90), h = dt / steps;
        for (let i = 0; i < steps; i++) {
          p.swing.addScaledVector(p.offset, -190 * h).addScaledVector(velocity, -0.75 * h);
          p.swing.multiplyScalar(Math.exp(-13 * h));
          p.offset.addScaledVector(p.swing, h).clampLength(0, 0.019);
        }
      }
      p.bone.position.copy(p.offset).applyQuaternion(inverse);
      p.last.copy(position);
    }
    ready = true;
  }
  return { bones: panels.map(p => p.bone), update };
}
