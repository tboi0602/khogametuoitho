import type { BodyBuild } from "../../../../../logic/look";
import { bodyProfile } from "../body-shape";

// Cross sections of the existing patterns, from seat to shoulder. Remove
// the old forward offset and fit all layers together, including fasteners,
// belt and waistband. Applies the Nam/Nữ torso silhouette uniformly so every
// shirt, coat, armor, and belt stays tailored with zero layer clipping.
const profile = [
  // Height, width scale, depth scale, original centre along Z.
  [0.7, 1, 1, 0],
  [0.844, 0.97, 0.89, 0.011],
  [0.94, 0.94, 0.75, 0.038],
  [1.02, 0.92, 0.69, 0.052],
  [1.115, 0.9, 0.665, 0.065],
  [1.207, 0.915, 0.69, 0.062],
  [1.28, 0.925, 0.748, 0.045],
  [1.395, 0.96, 0.86, 0.018],
  [1.49, 0.985, 0.94, 0.006],
  [1.575, 1, 1, 0],
] as const;

export function fitWaist(x: number, y: number, z: number, build: BodyBuild = "male"): [number, number] {
  let fx = x;
  let fz = z;
  if (y > profile[0][0] && y < profile[profile.length - 1][0]) {
    let i = 1;
    while (profile[i][0] < y) i++;
    const a = profile[i - 1], b = profile[i];
    const t = (y - a[0]) / (b[0] - a[0]);
    const width = a[1] + t * (b[1] - a[1]);
    const depth = a[2] + t * (b[2] - a[2]);
    const centre = a[3] + t * (b[3] - a[3]);
    fx = x * width;
    fz = (z - centre) * depth;
  }
  const [tw, td] = bodyProfile(build).torsoScale(y);
  return [fx * tw, fz * td];
}
