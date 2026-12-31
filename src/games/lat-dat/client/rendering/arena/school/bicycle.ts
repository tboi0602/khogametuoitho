import type { CampusMesh } from "./campus-mesh";
const rubber = "#303337",
  metal = "#aab9b6",
  iron = "#39484d";

export function bicycle(m: CampusMesh, x: number, paint: string, electric: boolean) {
  const r = electric ? 0.266 : 0.323,
    h = r + 0.029;
  for (const s of [-1, 1]) {
    const z = s * 0.56;
    m.ring(rubber, x, h, z, r, [1, 0, 0]);
    m.ring(metal, x, h, z, r - 0.033, [1, 0, 0]);
    for (let j = 0; j < 4; j++) {
      const dy = (r - 0.031) * Math.sin((j * Math.PI) / 4),
        dz = (r - 0.031) * Math.cos((j * Math.PI) / 4);
      m.rod(electric ? iron : metal, [x, h + dy, z + dz], [x, h - dy, z - dz], electric ? 0.009 : 0.004);
    }
    m.rod(iron, [x - 0.068, h, z], [x + 0.068, h, z], electric && s < 0 ? 0.103 : 0.029);
    for (const k of [-1, 1]) m.rod(paint, [x + k * 0.048, h, z], [x, 0.812, s * 0.385], 0.02);
    if (s === -1) m.rod(paint, [x, h, z], [x, 0.291, 0], 0.027);
    if (electric) {
      for (let j = -4; j < 4; j++) {
        const arc = (a: number): [number, number, number] => [
          x,
          h + (r + 0.042) * Math.cos(a),
          (r + 0.042) * Math.sin(a) + z,
        ];
        m.rod(paint, arc(j * 0.269), arc((j + 1) * 0.269), 0.023);
      }
    }
  }
  m.rod(paint, [x, 0.29, 0], [x, 0.831, -0.357], 0.027);
  m.rod(paint, [x, 0.29, 0], [x, 0.698, 0.422], electric ? 0.06 : 0.025);
  if (electric) {
    m.box(iron, x, 0.482, -0.088, 0.206, 0.343, 0.28);
    m.box(paint, x, 0.504, -0.082, 0.225, 0.18, 0.25);
    m.box(rubber, x, 0.276, 0.036, 0.28, 0.054, 0.402);
    m.box(iron, x, 0.701, -0.56, 0.238, 0.09, 0.493);
    m.ball(rubber, x, 0.765, -0.52, 0.149, 0.071, 0.295);
    m.box("#cf3b23", x, 0.706, -0.822, 0.16, 0.062, 0.036);
    m.rod(paint, [x, 0.964, 0.375], [x, 0.964, 0.565], 0.084);
    m.rod("#fff7bb", [x, 0.964, 0.563], [x, 0.964, 0.581], 0.069);
    for (const s of [-1, 1]) {
      m.rod(iron, [x + s * 0.155, 1.037, 0.4], [x + s * 0.252, 1.202, 0.458], 0.009);
      m.ball("#788f9b", x + s * 0.254, 1.217, 0.47, 0.063, 0.042, 0.021);
    }
  } else {
    m.rod(paint, [x, 0.719, -0.304], [x, 0.742, 0.414], 0.024);
    m.ring(iron, x + 0.06, 0.29, 0, 0.105, [1, 0, 0]);
    m.box(iron, x, 0.737, 0.64, 0.347, 0.021, 0.258);
    for (const s of [-1, 1]) {
      m.box(iron, x, 0.948, 0.64 + s * 0.137, 0.36, 0.018, 0.019);
      m.box(iron, x + s * 0.174, 0.948, 0.64, 0.019, 0.018, 0.28);
      for (const i of [-1, 1]) {
        m.rod(iron, [x + i * 0.16, 0.74, 0.64 + s * 0.121], [x + i * 0.16, 0.946, 0.64 + s * 0.137], 0.007);
        m.rod(iron, [x + s * 0.157, 0.74, 0.64 + i * 0.11], [x + s * 0.174, 0.946, 0.64 + i * 0.11], 0.007);
      }
    }
  }
  m.ball(rubber, x, 0.862, -0.331, 0.111, 0.051, 0.162);
  m.rod(metal, [x, 0.793, 0.39], [x, 1.041, 0.372], 0.023);
  for (const s of [-1, 1]) {
    m.rod(metal, [x, 1.041, 0.372], [x + s * 0.18, 1.072, 0.348], 0.016);
    m.rod(rubber, [x + s * 0.165, 1.072, 0.348], [x + s * 0.271, 1.072, 0.321], 0.023);
    m.rod(iron, [x + s * 0.078, 0.29, 0], [x + s * 0.096, 0.29 + s * 0.13, 0], 0.014);
    m.box(rubber, x + s * 0.13, 0.29 + s * 0.13, 0, 0.094, 0.027, 0.063);
  }
  m.rod(iron, [x, 0.26, -0.24], [x - 0.196, 0.031, -0.258], 0.014);
}
