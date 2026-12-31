import { blossom } from "./lawns";
import type { CampusMesh } from "./campus-mesh";

export function clothAndVase(m: CampusMesh, w: number, d: number, top: number) {
  const fabric = "#a33f42",
    ribbon = "#edaf88";
  m.box(fabric, 0, top + 0.008, 0, w + 0.048, 0.016, d + 0.048);
  for (const s of [-1, 1]) {
    m.box(fabric, 0, top - 0.11, s * (d / 2 + 0.012), w + 0.04, 0.24, 0.018);
    m.box(fabric, s * (w / 2 + 0.012), top - 0.11, 0, 0.018, 0.24, d + 0.047);
    m.box(ribbon, s * (w / 2 + 0.023), top - 0.19, 0, 0.005, 0.015, d + 0.047);
    m.box(ribbon, 0, top - 0.19, s * (d / 2 + 0.023), w + 0.04, 0.015, 0.005);
  }
  for (let i = -6; i <= 6; i++) m.box("#ce6158", -w / 2 - 0.024, top - 0.119, i * 0.12, 0.012, 0.22, 0.009);
  const x = -0.13,
    z = 0.58;
  m.rod("#caddde", [x, top, z], [x, top + 0.24, z], 0.062);
  m.ball("#f7efe0", x, top + 0.117, z, 0.102, 0.114, 0.102);
  m.rod("#33738b", [x, top + 0.21, z], [x, top + 0.24, z], 0.075);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4,
      dx = Math.cos(a),
      dz = Math.sin(a);
    const y = top + 0.44 + (i % 3) * 0.062;
    m.rod("#367149", [x, top + 0.19, z], [x + dx * 0.13, y, z + dz * 0.13], 0.007);
    blossom(m, x + dx * 0.13, y, z + dz * 0.13, i % 2 ? "#ff8790" : "#fff3d2", a);
  }
}
