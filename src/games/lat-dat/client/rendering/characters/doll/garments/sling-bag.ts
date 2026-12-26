import * as T from "three";
import { PART_INDEX } from "../../../../../logic/ragdoll/anatomy";
import { tint, torso, type Fabric } from "./fabric";

const canvas = new T.Color("#eebd82");

// Fitted coordinates, from the inner lug over the right shoulder, down the
// back and around the left flank to the outer lug. The last three values are
// the surface normal at each turn (including the top of the shoulder).
const path = [
  [0.109, 1.015, 0.299, 0, 0, 1],
  [0.099, 1.067, 0.277, 0.32, 0, 1],
  [0.062, 1.123, 0.247, 0.23, 0, 1],
  [0.018, 1.2, 0.25, 0.1, 0, 1],
  [-0.027, 1.28, 0.254, -0.1, 0, 1],
  [-0.063, 1.353, 0.261, -0.26, 0, 1],
  [-0.086, 1.405, 0.256, -0.34, 0, 1],
  [-0.114, 1.476, 0.242, -0.46, 0, 1],
  [-0.136, 1.55, 0.212, -0.54, 0, 1],
  [-0.15, 1.612, 0.179, -0.51, 0.46, 1],
  [-0.158, 1.641, 0.139, -0.34, 0.86, 0.6],
  [-0.162, 1.658, 0.087, -0.2, 1, 0.28],
  [-0.163, 1.664, 0, -0.18, 1, 0],
  [-0.16, 1.661, -0.085, -0.2, 1, -0.28],
  [-0.153, 1.647, -0.15, -0.34, 0.86, -0.6],
  [-0.133, 1.602, -0.188, -0.46, 0.44, -1],
  [-0.088, 1.536, -0.216, -0.38, 0, -1],
  [-0.026, 1.449, -0.245, -0.1, 0, -1],
  [0.035, 1.371, -0.26, 0.15, 0, -1],
  [0.105, 1.283, -0.235, 0.47, 0, -1],
  [0.161, 1.222, -0.201, 0.8, 0, -1],
  [0.218, 1.181, -0.146, 1, 0, -0.69],
  [0.25, 1.153, -0.078, 1, 0, -0.3],
  [0.258, 1.133, 0.005, 1, 0, 0],
  [0.25, 1.117, 0.083, 1, 0, 0.29],
  [0.241, 1.088, 0.162, 1, 0, 0.63],
  [0.251, 1.057, 0.226, 0.65, 0, 1],
  [0.27, 1.014, 0.295, 0.35, 0, 1],
] as const;

// Sweep one flat, closed cross-section along the whole strap. Anchor its
// ends to the same pelvis as the bag, independently of shirt hem sway.
function shoulderStrap(f: Fabric) {
  const centers = path.map(([x, y, z]) => new T.Vector3(x, y, z));
  const sides = 10;
  const vertex = new T.Vector3();
  for (const [i, [, y, , nx, ny, nz]] of path.entries()) {
    const tangent = new T.Vector3().subVectors(centers[i + 1] ?? centers[i], centers[i - 1] ?? centers[i]).normalize();
    const width = new T.Vector3().crossVectors(tangent, new T.Vector3(nx, ny, nz)).normalize();
    const normal = new T.Vector3().crossVectors(width, tangent);
    const [, , weight] = torso(y);
    for (let j = 0; j < sides; j++) {
      const angle = j * Math.PI * 2 / sides;
      vertex.copy(centers[i]).addScaledVector(width, 0.033 * Math.sin(angle)).addScaledVector(normal, 0.009 * Math.cos(angle));
      const a = f.addVertex(vertex.x, vertex.y, vertex.z, canvas,
        PART_INDEX.pelvis, PART_INDEX.chest, 0, 1 - weight, weight, 0);
      if (!i) continue;
      const b = j + 1 === sides ? a - j : a + 1;
      f.addTriangle(a - sides, b - sides, a);
      f.addTriangle(b - sides, b, a);
    }
  }
}

export function slingBag(f: Fabric) {
  shoulderStrap(f);
  // Sit just ahead of the sash, outside the resting hand's arc.
  f.loft("pelvis", [
    [0.784, 0.006, 0.004, 0.316, 0.202], [0.792, 0.097, 0.06, 0.314, 0.202],
    [0.826, 0.137, 0.089, 0.333, 0.203], [0.887, 0.146, 0.105, 0.383, 0.205],
    [0.982, 0.143, 0.11, 0.46, 0.21], [1.026, 0.132, 0.095, 0.475, 0.211],
    [1.043, 0.108, 0.073, 0.475, 0.211], [1.045, 0.002, 0.002, 0.475, 0.211],
  ], tint(canvas, -0.35), 24);
  f.loft("pelvis", [
    [0.93, 0.034, 0.02, 0.531, 0.205], [0.951, 0.125, 0.068, 0.506, 0.208],
    [0.988, 0.149, 0.113, 0.48, 0.21], [1.03, 0.139, 0.104, 0.489, 0.211],
    [1.046, 0.111, 0.085, 0.479, 0.211], [1.049, 0.002, 0.002, 0.479, 0.211],
  ], canvas, 24);
  f.loft("pelvis", [
    [0.916, 0.004, 0.004, 0.538, 0.205], [0.927, 0.024, 0.022, 0.552, 0.205],
    [0.949, 0.024, 0.024, 0.575, 0.205], [0.959, 0.004, 0.004, 0.578, 0.205],
  ], new T.Color("#845034"), 12);
}
