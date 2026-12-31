import type { Fitting } from "../../../../logic/solo/maps/school/fittings";
import type { CampusMesh } from "./campus-mesh";
const brass = "#e8b650",
  wood = "#7c492e",
  rim = "#f1dab0",
  iron = "#3e4645";
function drum(m: CampusMesh, x: number, y: number, r: number, h: number) {
  m.rod("#b63326", [x, y, 0], [x, y + h, 0], r);
  for (const t of [y + 0.025, y + h - 0.025]) m.rod(brass, [x, t - 0.023, 0], [x, t + 0.023, 0], r + 0.012);
  m.rod(rim, [x, y + h, 0], [x, y + h + 0.013, 0], r * 0.946);
  for (let j = 0; j < 16; j++) {
    const a = (j * Math.PI) / 8,
      b = a + Math.PI / 8;
    const dx = (r + 0.008) * Math.cos(a),
      z = (r + 0.008) * Math.sin(a);
    const low = y + 0.033,
      high = y + h - 0.033;
    const from = j % 2 ? low : high,
      to = j % 2 ? high : low;
    m.rod("#f3d295", [x + dx, from, z], [x + (r + 0.008) * Math.cos(b), to, (r + 0.008) * Math.sin(b)], 0.007);
    m.ball("#ffde93", x + dx, from, z, 0.014, 0.014, 0.014, true);
  }
  m.ring("#8d522f", x, y + h, 0, r * 0.98, [0, 1, 0]);
  m.ring("#8d522f", x, y + 0.011, 0, r, [0, 1, 0]);
}
function trumpet(m: CampusMesh, x: number, y: number) {
  m.box(wood, x, y - 0.191, 0, 0.31, 0.064, 0.155);
  for (const side of [-1, 1]) m.rod(brass, [x + side * 0.09, y - 0.176, 0], [x + side * 0.09, y - 0.099, 0], 0.009);
  m.rod("#946134", [x + 0.268, y, 0], [x + 0.272, y, 0], 0.09);
  m.ring(brass, x + 0.272, y, 0, 0.104, [1, 0, 0]);
  for (const k of [-1, 0, 1]) m.rod(rim, [x + k * 0.06, y + 0.058, 0], [x + k * 0.06, y + 0.067, 0], 0.02);
  m.rod(brass, [x - 0.225, y, 0], [x + 0.213, y, 0], 0.024);
  for (let i = 0; i < 6; i++)
    m.rod(brass, [x + 0.159 + i * 0.018, y, 0], [x + 0.179 + i * 0.018, y, 0], 0.023 + 0.009 * i + 0.0015 * i * i);
  m.rod(brass, [x - 0.14, y - 0.103, 0], [x + 0.126, y - 0.103, 0], 0.019);
  for (const k of [-1, 0, 1]) m.rod(brass, [x + k * 0.06, y - 0.103, 0], [x + k * 0.06, y + 0.062, 0], 0.013);
}
function cups(m: CampusMesh) {
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.365,
      y = 0.94;
    const metal = i % 2 ? "#cccfc8" : brass,
      scale = 1.23 - 0.21 * Math.abs(i);
    m.box(wood, x, y + 0.061, 0, 0.218, 0.118, 0.18);
    m.rod(metal, [x, y + 0.11, 0], [x, y + 0.37 * scale, 0], 0.035);
    m.ball(metal, x, y + 0.38 * scale, 0, 0.122, 0.16 * scale, 0.122);
    m.rod(metal, [x, y + 0.45 * scale, 0], [x, y + 0.5 * scale, 0], 0.139);
    for (const s of [-1, 1]) m.ring(metal, x + s * 0.116, y + 0.418 * scale, 0, 0.078, [0, 0, 1]);
  }
  for (let j = -3; j <= 3; j++) {
    const x = j * 0.249;
    for (const s of [-1, 1]) m.rod(s === 1 ? "#c6422e" : "#225e96", [x + s * 0.079, 0.845, 0], [x, 0.598, 0], 0.017);
    m.rod(j % 2 ? brass : "#cc8740", [x, 0.541, 0], [x, 0.541, 0.034], 0.074);
  }
}
function labCase(m: CampusMesh, chem: boolean) {
  const colors = ["#ba6d37", "#8cb7bc", "#82967e", "#bd9d68", "#647678"];
  for (let level = 0; level < 3; level++) {
    const y = 0.438 + level * 0.521;
    m.box(wood, 0, y, 0, 4.39, 0.036, 0.709);
    for (let i = 0; i < (chem ? 18 : 10); i++) {
      const x = chem ? (i - 8.5) * 0.226 : (i - 4.5) * 0.409;
      if (chem) {
        const h = 0.19 + 0.047 * ((i + level) % 4);
        m.rod(colors[(level + i) % 5], [x, y + 0.019, 0], [x, y + h, 0], 0.073);
        m.rod("#473c36", [x, y + h, 0], [x, y + h + 0.062, 0], 0.046);
        m.box("#fff5cf", x, y + 0.118, 0.067, 0.116, 0.091, 0.015);
        m.box(iron, x, y + 0.127, 0.076, 0.077, 0.015, 0.006);
      } else {
        m.box("#a8c9bb", x, y + 0.209, -0.09, 0.357, 0.373, 0.029);
        m.box(wood, x, y + 0.031, 0, 0.361, 0.058, 0.23);
        if (level === 0) {
          m.rod("#538165", [x, y + 0.057, 0], [x, y + 0.39, 0], 0.009);
          for (let j = 0; j < 4; j++)
            m.ball(
              j % 2 ? "#60893e" : "#447247",
              x + (j % 2 ? 0.064 : -0.062),
              y + 0.137 + j * 0.067,
              0,
              0.071,
              0.036,
              0.025,
            );
        } else if (level === 1) {
          m.ball("#7c9890", x, y + 0.223, 0, 0.103, 0.057, 0.04);
          m.ball(iron, x + 0.062, y + 0.24, 0.037, 0.012, 0.012, 0.012);
          m.ball("#b46e36", x - 0.102, y + 0.225, 0, 0.045, 0.068, 0.03, true);
        } else {
          for (const s of [-1, 1]) {
            m.ball(colors[i % 5], x + s * 0.068, y + 0.273, 0, 0.065, 0.092, 0.028);
            m.ball("#bd6d2f", x + s * 0.055, y + 0.179, 0.015, 0.051, 0.048, 0.031);
          }
          m.rod(iron, [x, y + 0.142, 0], [x, y + 0.296, 0], 0.011);
        }
      }
    }
  }
}

export function displayCases(m: CampusMesh, p: Fitting) {
  const { kind, h, w, d } = p;
  if (!["drums", "trophies", "chemicals", "specimens"].includes(kind)) return;
  m.at(p, p.y);
  m.contact(0, 0, 0, w * 1.7, d * 2.5);
  m.box(kind === "drums" || kind === "trophies" ? "#485256" : "#927653", 0, h / 2, -d / 2, w, h, 0.053);
  for (const s of [-1, 1]) m.box(wood, s * (w / 2 - 0.028), h / 2, 0, 0.056, h, d);
  for (const y of [0.385, h - 0.105]) m.box(wood, 0, y, 0, w, 0.078, d);
  m.box(m.weathered("timber"), 0, 0.024, 0, w, 0.048, d);
  m.box(wood, 0, 0.346, 0, w, 0.036, d);
  for (const sign of [-1, 1]) m.box(wood, 0, sign < 0 ? 0.421 : h - 0.157, d / 2 + 0.042, w, 0.025, 0.096);
  if (kind === "drums" || kind === "trophies") {
    m.box(wood, 0, 0.918, 0, w, 0.044, d);
    if (kind === "trophies") cups(m);
    else {
      drum(m, 0, 0.941, 0.318, 0.583);
      for (const s of [-1, 1]) {
        for (let i = 0; i < 2; i++) drum(m, s * (0.603 + i * 0.466), 0.941, 0.207, 0.289);
        trumpet(m, s * 0.96, 0.647);
        trumpet(m, s * 0.32, 0.647);
      }
    }
  } else labCase(m, kind === "chemicals");
  const label =
    kind === "drums"
      ? "ĐỘI NGHI THỨC"
      : kind === "trophies"
        ? "THÀNH TÍCH"
        : kind === "chemicals"
          ? "TỦ HÓA CHẤT"
          : "MẪU VẬT SINH HỌC";
  m.box(wood, 0, h - 0.077, 0, w, 0.15, d + 0.03);
  m.sign(label, 0, h - 0.083, d / 2 + 0.022, 1.25, 0.154, "#244c4a", rim);
  if (w > 3) m.box(wood, 0, h / 2 + 0.135, d / 2, 0.03, h - 0.57, 0.055);
}
