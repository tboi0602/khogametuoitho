import { DoubleSide } from "three";
import type { CampusMesh } from "../../arena/school/campus-mesh";
import { surfaceGrid } from "../../arena/school/parametric-surface";
type Section = [number, number, number, number?, number?];

function silk(sections: Section[], fold: number, neckline = true) {
  return surfaceGrid(48, sections.length - 1, (u, _v, _i, j) => {
    const [y, w, d, x = 0, z = 0] = sections[j],
      a = (u - 0.5) * 2 * Math.PI;
    const drape = 1 + fold * (1 - y) * Math.cos(a * 7 + y * 2.5);
    return [
      x + w * Math.sin(a) * drape - (0.017 * Math.max(0, y - 0.9)) / 0.44,
      y - (neckline && y > 1.3 ? 0.044 * Math.max(0, Math.cos(a)) ** 3 : 0),
      z + d * Math.cos(a) * drape + (0.014 * Math.max(0, y - 0.9)) / 0.44,
      u,
      y / 1.38,
    ];
  });
}
function embroideredSilk(m: CampusMesh) {
  const silk = m.surface("lotus-silk", 1024, 1024, (c) => {
    const gradient = c.createLinearGradient(0, 0, 0, 1024);
    for (const [i, col] of ["#281e41", "#1c142e", "#211639", "#132953", "#027a83", "#172246"].entries())
      gradient.addColorStop([0, 0.25, 0.43, 0.61, 0.73, 1][i], col);
    c.fillStyle = gradient;
    c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 17; i++) {
      const a = c.createLinearGradient(i * 61, 0, i * 61 + 61, 0);
      a.addColorStop(0, "#07001e00");
      a.addColorStop(0.4, "#59418022");
      a.addColorStop(1, "#07001e00");
      c.fillStyle = a;
      c.fillRect(i * 61, 0, 61, 1024);
    }
    for (const ox of [0, 512, 1024]) {
      c.strokeStyle = "#5c9434";
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(ox - 153, 442);
      c.bezierCurveTo(ox + 24, 522, ox + 80, 414, ox + 139, 340);
      c.stroke();
      for (let i = 0; i < 15; i++) {
        const x = ox - 142 + i * 19,
          y = 457 - i * i * 0.43 + Math.sin(i * 4.1) * 18;
        c.save();
        c.translate(x, y);
        c.rotate(i * 0.54);
        for (let j = 0; j < 4; j++) {
          c.rotate(Math.PI * 0.5);
          c.fillStyle = ["#b41870", "#f34597", "#dd287e", "#ff79ac"][j];
          c.beginPath();
          c.ellipse(0, 12, 10, 15, 0, 0, Math.PI * 2);
          c.fill();
        }
        c.fillStyle = "#ffbf67";
        c.beginPath();
        c.arc(0, 0, 3, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
    }
  });
  silk.side = DoubleSide;
  return silk;
}

export function aoDai(m: CampusMesh) {
  const tunic = embroideredSilk(m);
  for (const s of [-1, 1]) {
    const x = s * 0.097,
      z = s * 0.043;
    m.rod("#c28969", [x, 0.035, z], [x, 0.21, z], 0.039);
    m.ball("#281b26", x, 0.031, z + 0.027, 0.052, 0.031, 0.127);
    m.ball("#c28969", x, 0.064, z + 0.047, 0.044, 0.027, 0.098);
    m.ball("#251b26", x, 0.074, z + 0.064, 0.051, 0.025, 0.043);
    const satin = m.surface("pink-satin", 256, 256, (c) => {
      const g = c.createLinearGradient(0, 0, 256, 0);
      for (let j = 0; j <= 32; j++) g.addColorStop(j / 32, ["#eb71a5", "#ff9bc7", "#ffb1ce", "#ff94cb"][j % 4]);
      c.fillStyle = g;
      c.fillRect(0, 0, 256, 256);
    });
    m.geometry(
      silk(
        [
          [0.071, 0.095, 0.102, x, z],
          [0.12, 0.09, 0.105, x, z],
          [0.34, 0.079, 0.087, x, z],
          [0.51, 0.072, 0.092, x * 0.92, z + 0.01],
          [0.73, 0.088, 0.112, x * 0.86, 0],
          [0.89, 0.069, 0.093, x * 0.74, 0],
          [0.95, 0.05, 0.069, x * 0.68, 0],
        ],
        0.09,
      ),
      satin,
    );
    // The two loose tails meet at the hips and leave the pink trousers visible.
    m.geometry(
      surfaceGrid(32, 16, (u, v) => {
        const a = (u - 0.5) * 2 * (0.83 + v * 0.74),
          y = 0.262 + 0.65 * v;
        const r = 0.224 - v * 0.052;
        return [
          s * r * Math.sin(a) + 0.026 * (1 - v),
          y + 0.015 * Math.cos(a * 5) * (1 - v),
          s *
            (0.14 * Math.cos(a) + (0.067 + 0.015 * Math.sin(a * 10)) * (1 - v) + 0.007 * Math.sin(a * 6) * v * (1 - v)),
          (s === 1 ? 0.5 : 0) + a / (Math.PI * 2),
          y / 1.38,
        ];
      }),
      tunic,
    );
  }
  m.geometry(
    silk(
      [
        [0.888, 0.166, 0.127],
        [0.943, 0.153, 0.112],
        [1.016, 0.132, 0.094],
        [1.07, 0.14, 0.095],
        [1.155, 0.151, 0.105, 0, 0.009],
        [1.213, 0.157, 0.114, 0, 0.014],
        [1.265, 0.16, 0.097],
        [1.303, 0.175, 0.085],
        [1.334, 0.167, 0.071],
        [1.343, 0.138, 0.069],
        [1.345, 0.119, 0.065],
      ],
      0,
    ),
    tunic,
  );
  m.geometry(
    silk(
      [
        [1.278, 0.121, 0.072, 0, -0.002],
        [1.33, 0.128, 0.074, 0, -0.003],
        [1.35, 0.12, 0.068, 0, -0.003],
        [1.372, 0.081, 0.061, 0, -0.011],
        [1.39, 0.049, 0.052, 0, -0.017],
      ],
      0,
      false,
    ),
    "#bf876e",
  );
  for (let i = -12; i < 12; i++) {
    const pt = (n: number): [number, number, number] => [
      n * 0.006 - 0.016,
      1.315 + n * n * 0.00032,
      0.103 - 0.000225 * n * n,
    ];
    m.rod("#edcc99", pt(i), pt(i + 1), 0.00125);
  }
  m.ball("#f7e7cf", -0.016, 1.311, 0.104, 0.005, 0.006, 0.003);
}
