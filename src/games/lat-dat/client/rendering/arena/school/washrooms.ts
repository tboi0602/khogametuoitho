import { boysSide, washDoor, restrooms, sides, stalls, washFloor } from "../../../../logic/solo/maps/school/washrooms";
import type { Fitting } from "../../../../logic/solo/maps/school/fittings";
import type { CampusMesh } from "./campus-mesh";
import { surfaceGrid } from "./parametric-surface";

const ceramic = "#f9ffff",
  basin = "#b5d5d6",
  metal = "#687e86",
  enamel = "#246463";

// One continuous ceramic shell shared by both walls. The rim rises into
// the splashback at the wall and curves down into a recessed drain.
function urinalShell() {
  const profile = [
    [0.001, 0.275, 0],
    [0.109, 0.315, 0],
    [0.17, 0.418, 0.16],
    [0.209, 0.53, 0.79],
    [0.214, 0.576, 0.97],
    [0.203, 0.593, 1],
    [0.177, 0.591, 0.98],
    [0.158, 0.554, 0.83],
    [0.096, 0.443, 0.04],
    [0.035, 0.419, 0],
  ];
  return surfaceGrid(32, profile.length - 1, (u, _v, _i, j) => {
    const a = u * Math.PI * 2,
      front = Math.cos(a);
    const [radius, height, rise] = profile[j];
    const back = Math.max(0, -front);
    return [radius * Math.sin(a), height + 0.54 * rise * back ** 2, radius * front * (front < 0 ? 0.88 : 1.05)];
  });
}

export function washrooms(m: CampusMesh, fittings: Fitting[]) {
  const shell = urinalShell();
  for (const s of restrooms) {
    m.at(s);
    if (s.staff) {
      const z = -0.36;
      m.box("#78868b", -3.18, 0.135, z, 0.21, 0.012, 0.21);
      for (let i = -2; i <= 2; i++) m.box("#39464a", -3.18, 0.144, z + i * 0.035, 0.18, 0.013, 0.014);
      m.rod(metal, [-2.74, 0.13, z], [-2.74, 1.04, z], 0.042);
      m.rod(metal, [-2.74, 1.04, z], [-3.11, 1.04, z], 0.043);
      m.rod(metal, [-3.11, 1.04, z], [-3.11, 0.91, z], 0.048);
      m.rod("#9c804b", [-2.91, 1.04, z], [-2.91, 1.16, z], 0.033);
      m.rod("#be4232", [-2.91, 1.16, z - 0.095], [-2.91, 1.16, z + 0.095], 0.025);
    }
    const d = s.depth / 2,
      extended = s.staff ? 0.48 : 1.54,
      slope = 0.73 / d;
    m.box("#ffeab7", 0, 3.23, 0, s.width + 0.45, 0.16, s.depth + 0.46);
    for (const sign of sides) {
      m.at(washDoor(s, sign));
      m.sign(sign === boysSide ? "NAM" : "NỮ", 0, 2.69, 0.088, 1.24, 0.315, sign === boysSide ? "#1c6288" : "#a34759");
      for (const dx of [-0.63, 0.63]) m.box(enamel, dx, 1.31, 0, 0.063, 2.4, 0.21);
      m.box(enamel, 0, 2.47, 0, 1.33, 0.061, 0.21);
      m.at(s);
      const span = d + (sign > 0 ? extended : 0.46);
      const angle = sign * Math.atan(slope);
      const y = 4.04 - (span * slope) / 2;
      m.box("#679788", 0, y, (sign * span) / 2, s.width + 0.76, 0.103, span / Math.cos(angle), angle);
      for (let i = -s.width / 2 - 0.25; i <= s.width / 2 + 0.3; i += 0.21)
        m.box("#9ec0a3", i, y + 0.069, (sign * span) / 2, 0.045, 0.043, span / Math.cos(angle), angle);
      for (let i = 0; i < 12; i++)
        m.box(
          "#efcb85",
          sign * (s.width / 2 - 0.03),
          3.34 + i * 0.054,
          0,
          0.12,
          0.064,
          (2 * (4.04 - 3.34 - i * 0.054)) / slope,
        );
      m.box("#5d7b70", 0, 4.03 - span * slope, sign * span, s.width + 0.8, 0.14, 0.11);
      if (!s.staff) {
        for (const j of [1.1, 2.35, 3.6]) {
          m.box("#7d846c", sign * j, 2.52, d + 0.084, 1.1, 0.4, 0.03);
          for (let k = 0; k < 4; k++) m.box("#ffebbc", sign * j, 2.35 + k * 0.11, d + 0.12, 1.14, 0.046, 0.12, 0.29);
        }
        m.rod(metal, [sign * 3.97, 2.44, d + 0.08], [sign * 3.97, 4.04 - (d + 1.49) * slope, d + 1.49], 0.035);
      }
    }
    m.box("#719884", 0, 4.094, 0, s.width + 0.88, 0.14, 0.205);
    m.sign(s.staff ? "VỆ SINH GIÁO VIÊN" : "KHU VỆ SINH HỌC SINH", 0, 3, d + 0.14, s.staff ? 2.53 : 3.3, 0.252, enamel);
    for (let z = -d; z < d; z += 0.45) m.box("#adbbb4", 0, washFloor + 0.001, z, s.width, 0.002, 0.011);
    for (let x = -s.width / 2; x < s.width / 2; x += 0.45)
      m.box("#adbbb4", x, washFloor + 0.001, 0, 0.011, 0.002, s.depth);
  }
  for (const p of stalls) {
    m.at(p, washFloor);
    m.box(enamel, 0, 2.05, 0.85, 1.39, 0.087, 0.08);
  }
  for (const p of fittings) {
    if (p.kind !== "sink" && p.kind !== "toilet" && p.kind !== "urinal") continue;
    m.at(p, p.y);
    if (p.kind === "sink") {
      m.box("#4c9788", 0, 0.36, -0.07, p.w, 0.72, 0.53);
      m.box("#ebf3dd", 0, 0.75, 0, p.w, 0.12, p.d);
      for (const side of sides) {
        m.box(ceramic, 0, 0.83, side * 0.323, p.w, 0.12, 0.07);
        m.box(ceramic, side * 3.79, 0.83, 0, 0.066, 0.12, p.d);
      }
      m.box("#75acb0", 0, 0.815, 0, p.w - 0.12, 0.013, 0.54);
      for (let x = -3.2; x <= 3.21; x += 0.8) {
        m.rod(metal, [x, 0.85, -0.31], [x, 1.2, -0.31], 0.028);
        m.rod(metal, [x, 1.2, -0.31], [x, 1.2, 0], 0.027);
        m.rod(metal, [x, 1.21, 0], [x, 1.13, 0], 0.026);
        m.box(enamel, x, 1.25, -0.31, 0.138, 0.039, 0.044);
      }
    } else if (p.kind === "urinal") {
      m.box(ceramic, 0, 0.727, -0.165, 0.276, 0.742, 0.088);
      m.geometry(shell, ceramic);
      m.rod("#67777a", [0, 0.405, 0], [0, 0.421, 0], 0.037);
      m.rod("#bcc5c4", [0, 1.093, -0.141], [0, 1.3, -0.141], 0.017);
      m.rod(metal, [0, 1.285, -0.203], [0, 1.285, -0.091], 0.041);
      m.rod("#c1cecc", [0, 1.285, -0.092], [0, 1.285, -0.077], 0.027);
      m.contact(0, 0, 0, 0.71, 0.64);
    } else {
      m.box(ceramic, 0, 0.597, -0.26, 0.43, 0.45, 0.177);
      m.box("#d0e2df", 0, 0.826, -0.26, 0.45, 0.034, 0.19);
      m.ball(ceramic, 0, 0.32, 0.07, 0.224, 0.162, 0.28);
      m.ball(basin, 0, 0.462, 0.08, 0.158, 0.028, 0.197);
      m.rod(ceramic, [0, 0, 0.02], [0, 0.29, 0.02], 0.139);
      m.contact(0, 0, 0, 1, 1.25);
    }
  }
  m.flush();
}
