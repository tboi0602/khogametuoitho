import { CatmullRomCurve3, Vector3 } from "three";
import { bicyclePose } from "../../../../logic/solo/maps/school/plan";
import type { CampusMesh } from "../../arena/school/campus-mesh";
import { surfaceGrid } from "../../arena/school/parametric-surface";
import { aoDai } from "./ao-dai";
import { portrait } from "./portrait";

type Joint = [number, number, number, number];
type Point = [number, number, number];
const skin = "#c78b70";

// Sweep a varying radius along a bent arm. Transporting the frame avoids
// flipping the cross-section as the sleeve changes direction at the elbow.
function sweep(joints: Joint[]) {
  const path = new CatmullRomCurve3(joints.map(([x, y, z]) => new Vector3(x, y, z)));
  const rows = (joints.length - 1) * 5;
  const frames = path.computeFrenetFrames(rows, false),
    lengths = path.getLengths(rows);
  return surfaceGrid(24, rows, (u, v, _i, j) => {
    const k = v * (joints.length - 1),
      index = Math.min(Math.floor(k), joints.length - 2);
    const r = joints[index][3] + (joints[index + 1][3] - joints[index][3]) * (k - index);
    const frame = Math.round((rows * lengths[j]) / lengths[rows]);
    const a = u * 2 * Math.PI;
    const p = path
      .getPoint(v)
      .addScaledVector(frames.normals[frame], r * Math.cos(a))
      .addScaledVector(frames.binormals[frame], r * Math.sin(a));
    return [p.x, p.y, p.z];
  });
}

function hold(m: CampusMesh, side: number) {
  const { x, z, gripX, gripY, gripZ } = bicyclePose;
  const far = side < 0;
  const gx = x + side * gripX,
    gz = z + gripZ;
  const shoulder: Joint = far ? [-0.162, 1.298, 0.018, 0.064] : [0.137, 1.296, 0.008, 0.064];
  const elbow: Joint = far ? [-0.404, 1.104, 0.079, 0.046] : [0.199, 1.067, 0.185, 0.047];
  const wrist: Joint = [gx + (far ? 0.042 : 0.054), gripY + 0.04, gz - (far ? 0.057 : 0.039), 0.026];
  const [ex, ey, ez] = elbow,
    [wx, wy, wz] = wrist;
  function between(t: number, r: number): Joint {
    return [ex + (wx - ex) * t, ey + (wy - ey) * t, ez + (wz - ez) * t, r];
  }
  const fabric = "#241a39";
  m.geometry(
    sweep([
      [-0.015 + side * 0.083, 1.306, 0.011, 0.032],
      [-0.015 + side * 0.123, 1.307, 0.012, 0.049],
      shoulder,
      far ? [-0.246, 1.246, 0.043, 0.062] : [0.179, 1.235, 0.061, 0.059],
      far ? [-0.351, 1.142, 0.055, 0.052] : [0.207, 1.118, 0.128, 0.052],
      elbow,
      between(0.17, 0.045),
      between(0.36, 0.042),
      between(0.39, 0.042),
      between(0.394, 0.033),
    ]),
    fabric,
  );
  m.geometry(
    sweep([
      between(0.25, 0.037),
      between(0.41, 0.038),
      between(0.64, 0.034),
      between(0.92, 0.026),
      wrist,
      [gx + 0.016, gripY + 0.031, gz - 0.013, 0.03],
      [gx, gripY + 0.026, gz, 0.024],
    ]),
    skin,
  );
  const axis = new Vector3(wx - ex, wy - ey, wz - ez).normalize().toArray() as Point;
  for (let i = 0; i < 4; i++) {
    const [u, h, v] = between(0.9 + i * 0.014, 0);
    m.ring(far ? "#c6cbca" : "#709679", u, h, v, 0.0285, axis);
    if (far && i === 1) m.ball("#dec897", u, h + 0.026, v, 0.013, 0.005, 0.014);
  }
  // Fingers curve round the rubber grip, with the thumb underneath it.
  m.ball(skin, gx, gripY + 0.026, gz, 0.036, 0.021, 0.046);
  for (let i = 0; i < 4; i++) {
    const off = (i - 1.5) * 0.018,
      y = gripY + off * 0.177,
      z = gz + off,
      x = gx - off * side * 0.106;
    m.geometry(
      sweep([
        [x + 0.009, y + 0.026, z, 0.011],
        [x - 0.023, y + 0.023, z, 0.01],
        [x - 0.029, y - 0.002, z, 0.009],
        [x - 0.018, y - 0.021, z, 0.0085],
        [x - 0.008, y - 0.024, z, 0.004],
      ]),
      skin,
    );
  }
  m.geometry(
    sweep([
      [gx + 0.018, gripY + 0.021, gz - 0.018, 0.015],
      [gx + 0.027, gripY + 0.003, gz + 0.003, 0.012],
      [gx + 0.023, gripY - 0.018, gz + 0.017, 0.009],
      [gx + 0.013, gripY - 0.02, gz + 0.021, 0.004],
    ]),
    skin,
  );
}

export function teacher(m: CampusMesh) {
  m.contact(0, 0, 0.012, 0.82, 0.57);
  for (const side of [-1, 1]) m.contact(side * 0.097, 0.002, side * 0.043 + 0.027, 0.22, 0.39);
  aoDai(m);
  portrait(m);
  for (const side of [-1, 1]) hold(m, side);
}
