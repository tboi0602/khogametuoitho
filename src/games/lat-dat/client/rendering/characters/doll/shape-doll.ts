import * as T from "three";
import { ARM_SCALE, LEG_SCALE, BIND_PARTS, HAND_LOCAL, HIP_X, PART_INDEX, PARTS } from "../../../../logic/ragdoll/anatomy";
import { ARM_GIRTH } from "./proportions";

// Match the waist of both body meshes and compensate for the shorter legs.
// Fade across the shoulders and hips to keep the continuous skin smooth.
export function shapeDoll(positions: Float32Array, groups: Float32Array, normals: Float32Array, occlusion: Float32Array) {
  const smooth = T.MathUtils.smoothstep;
  const normal = new T.Vector3(), rounded = new T.Vector3();
  // The authored mitten extends past the grip. Fit both the GLB and fallback
  // to the physical fingertip so the palm can plant flat when bracing a fall.
  const grip = BIND_PARTS[PART_INDEX.lowerArmL].at[1] + HAND_LOCAL[1] / ARM_SCALE;
  let tip = grip;
  for (let v = 0; v < groups.length; v++) {
    if (groups[v] === 1) tip = Math.min(tip, positions[v * 3 + 1]);
  }
  const forearm = 1.18;
  const arm = BIND_PARTS[PART_INDEX.lowerArmL].at;
  const capsule = PARTS[PART_INDEX.lowerArmL].shape;
  const shin = PARTS[PART_INDEX.shinL].shape;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], y = positions[i + 1], z = positions[i + 2];
    const side = Math.sign(x);
    if (groups[i / 3] === 1 && y < forearm) {
      positions[i + 1] += (grip - tip) * (forearm - y) / (forearm - tip);
    }
    const leg = groups[i / 3] === 2 ? 1 - smooth(y, 0.64, 0.86) : 0;
    const neck = 1 - smooth(Math.abs(y - 1.68), 0, 0.065);
    positions[i] = x * (1 - 0.24 * neck)
      + (x - side * HIP_X) * 0.13 * leg;
    // Keep the shoe inside the shin's rounded contact end. The calf's
    // depth compensation would otherwise lengthen the toe through a ledge.
    const shoe = leg * (1 - smooth(y, 0.14, 0.27));
    positions[i + 2] = z * (1 - 0.24 * neck + 0.27 * leg
      - shoe * (0.27 + 0.47 * smooth(z, -0.04, 0.09))
      - 0.22 * leg * smooth(y, 0.22, 0.37) * (1 - smooth(y, 0.44, 0.58)));
    // The exported torso was deep, while the fallback narrowed below the
    // ribs. Fit both to the same oval, centred below the chest.
    if (groups[i / 3] === 0 && y > 0.86 && y < 1.53) {
      // Leave the welded armhole in its authored coordinates.
      const armhole = smooth(Math.abs(x), 0.16, 0.21) * smooth(y, 1.29, 1.37);
      const blend = smooth(y, 0.86, 0.98) * (1 - smooth(y, 1.405, 1.53)) * (1 - armhole);
      const ribs = smooth(y, 1.13, 1.42);
      const w = 0.214 + 0.012 * ribs, d = 0.205 + 0.017 * ribs;
      const fit = T.MathUtils.lerp(1, 1 / Math.max(0.5, Math.hypot(x / w, z / d)), blend);
      positions[i] *= fit;
      positions[i + 2] *= fit;
      rounded.set(x / (w * w), 0, z / (d * d)).normalize();
      normal.fromArray(normals, i).lerp(rounded, blend).normalize().toArray(normals, i);
    }
    if (shoe > 0 && shin.kind === "capsule") {
      const ankle = BIND_PARTS[PART_INDEX.shinL].at[1] - shin.half / LEG_SCALE;
      const dx = positions[i] - side * HIP_X, dy = Math.min(0, y - ankle);
      const fit = Math.min(1, shin.radius / (LEG_SCALE * Math.hypot(dx, dy, positions[i + 2])));
      positions[i] = side * HIP_X + dx * fit;
      positions[i + 1] += dy * (fit - 1);
      positions[i + 2] *= fit;
    }
    // Fit the mitten to the rounded contact end, including the outward
    // offset of the sculpted wrist. Keep the grip tip at its original height.
    if (groups[i / 3] === 1 && y < forearm && capsule.kind === "capsule") {
      const wrist = 1 - smooth(y, 1, forearm);
      const dx = x - side * arm[0] - side * 0.028 * wrist;
      const end = Math.max(0, (arm[1] - positions[i + 1]) * ARM_SCALE - capsule.half);
      const radius = Math.min(capsule.radius, Math.sqrt(Math.max(0, 0.11 ** 2 - end ** 2)));
      const fit = Math.min(1, radius / Math.max(0.001, Math.hypot(dx, z)));
      positions[i] = side * arm[0] + dx * fit;
      positions[i + 2] = z * fit;
    }

    // Taper only the bare arm around its own axis. Fade into the palm and
    // shoulder so the grip and the seam with the torso stay in place.
    const width = Math.abs(x);
    if (groups[i / 3] === 1) {
      const taper = (1 - ARM_GIRTH) * smooth(positions[i + 1], 1.03, 1.14)
        * (1 - smooth(y, 1.47, 1.62)) * smooth(width, 0.22, 0.30);
      positions[i] += (side * arm[0] - positions[i]) * taper;
      positions[i + 2] *= 1 - taper;
    }

    // Blend both sides of the sleeve seam into a single rounded shoulder.
    // Keep the underside open so lifting an arm never drags the flank with it.
    // Lower the shirt and sleeve continuously across the seam while keeping
    // the elbow, neck and climbing reach in their original positions.
    const slope = smooth(width, 0.105, 0.415) * smooth(y, 1.27, 1.59) * (1 - smooth(y, 1.67, 1.80));
    positions[i + 1] -= 0.068 * slope;
    const shoulder = smooth(width, 0.09, 0.23) * (1 - smooth(width, 0.31, 0.44))
      * smooth(y, 1.33, 1.46) * (1 - smooth(y, 1.51, 1.625));
    if (shoulder <= 0) continue;
    const surface = smooth(Math.abs(z), 0.008, 0.09);
    const depth = 0.165 - 0.32 * (width - 0.16);
    const fill = Math.max(0, depth - Math.abs(z));
    positions[i + 2] += Math.sign(z) * fill * shoulder * surface;
    rounded.set(x * 1.7, (y - 1.51) * 3, Math.sign(z)).normalize();
    normal.fromArray(normals, i).lerp(rounded, shoulder * surface * 0.91).normalize().toArray(normals, i);
    for (let j = i; j < i + 3; j++) occlusion[j] += (1 - occlusion[j]) * shoulder * 0.85;
  }
}
