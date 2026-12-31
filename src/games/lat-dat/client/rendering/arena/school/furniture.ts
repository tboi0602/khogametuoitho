import type { Fitting } from "../../../../logic/solo/maps/school/fittings";
import { seeded } from "../../../../logic/levels/seeded";
import { clothAndVase } from "./teacher-table";
import type { CampusMesh } from "./campus-mesh";

const wood = "#bc7340",
  edge = "#90482b",
  iron = "#415657",
  stone = "#ede0c4";
const books = ["#3a7c91", "#ce6441", "#52825a", "#ffc547", "#fff2bf", "#964637"];

function towerSpeaker(m: CampusMesh, p: Fitting) {
  const { w, h, d } = p;
  const black = "#20242b",
    rim = "#525960",
    front = d / 2;
  m.contact(0, 0, 0, w * 1.6, d * 1.55);
  m.box(black, 0, h / 2, 0, w, h, d);
  m.box("#303740", 0, h / 2, front, w - 0.045, h - 0.055, 0.019);
  for (const y of [0.34, 0.87]) {
    m.rod("#161c24", [0, y, front], [0, y, front + 0.026], 0.221);
    for (const radius of [0.218, 0.176, 0.075])
      m.ring(radius === 0.218 ? rim : "#282f38", 0, y, front + 0.03, radius, [0, 0, 1]);
    m.ball(black, 0, y, front + 0.03, 0.072, 0.072, 0.027);
  }
  m.box("#12171f", 0, 1.225, front + 0.014, 0.36, 0.116, 0.028);
  m.box(rim, 0, 1.225, front + 0.031, 0.23, 0.05, 0.009);
  m.box("#17212d", -0.097, 1.371, front + 0.014, 0.17, 0.074, 0.026);
  m.sign("bt", -0.097, 1.371, front + 0.031, 0.11, 0.05, "#17212d", "#8ed8ff");
  for (const x of [0.045, 0.106, 0.167]) m.rod("#adb1ad", [x, 1.37, front], [x, 1.37, front + 0.04], 0.021);
}

export function furniture(m: CampusMesh, p: Fitting) {
  const { kind, w, h, d } = p;
  m.at(p, p.y);
  if (kind === "speaker") {
    towerSpeaker(m, p);
  } else if (kind === "desk" || kind === "teacher") {
    m.contact(0, 0, 0, w * 2, d * 1.68);
    const big = kind === "teacher";
    const x = big ? 0 : -0.195;
    m.box(m.weathered("timber"), x, h - 0.04, 0, big ? w : 0.5, 0.08, d);
    m.box(edge, x - 0.2, h - 0.18, 0, 0.06, 0.27, d - 0.04);
    for (const s of [-1, 1]) {
      const z = s * (d / 2 - 0.1);
      m.box(iron, x, 0.36, z, 0.065, 0.71, 0.065);
      m.box(iron, 0, 0.04, z, w, 0.06, 0.065);
      if (!big) {
        m.box(iron, 0.31, 0.4, z, 0.06, 0.78, 0.06);
        m.box(iron, 0.04, 0.4, z, 0.53, 0.055, 0.055);
      }
    }
    if (big && p.y > 0.4) clothAndVase(m, w, d, h);
    if (!big) {
      m.box("#cd8650", 0.225, 0.459, 0, 0.35, 0.064, d);
      m.box(wood, 0.366, 0.735, 0, 0.072, 0.2, d, 0, -0.13);
    } else {
      m.box(m.weathered("mahogany"), -0.06, 0.39, 0, 0.55, 0.68, d - 0.06);
      m.box("#134d70", 0, h + 0.024, 0.25, 0.3, 0.047, 0.22);
      m.box("#ffefc5", 0, h + 0.064, 0.26, 0.285, 0.035, 0.21);
      m.rod("#257e79", [0, h, -0.36], [0, h + 0.16, -0.36], 0.063);
      for (const off of [-0.035, 0, 0.035])
        m.rod("#e39533", [off, h + 0.13, -0.36], [off * 1.6, h + 0.27, -0.36], 0.009);
    }
  } else if (kind === "bookcase") {
    const r = seeded(Math.round(p.x * 123 + p.z * 41) >>> 0);
    m.box(edge, 0, h / 2, -d / 2, w, h, 0.06);
    for (const s of [-1, 1]) m.box(wood, (s * w) / 2, h / 2, 0, 0.07, h, d);
    const rows = h < 1 ? 2 : 5;
    for (let i = 0; i <= rows; i++) {
      m.box(wood, 0, (i * h) / rows, 0, w, 0.051, d);
      if (i < rows)
        for (let j = 0; j < 18; j++) {
          const bh = 0.2 + r() * 0.148;
          m.box(
            books[Math.floor(r() * books.length)],
            ((j - 8.5) * (w - 0.13)) / 18,
            bh / 2 + (i * h) / rows + 0.025,
            0,
            (w - 0.23) / 18,
            bh,
            0.35,
          );
          if (j % 3 === 1)
            m.box("#ffe6ae", ((j - 8.5) * (w - 0.13)) / 18, (i * h) / rows + 0.101, 0.178, 0.065, 0.036, 0.007);
        }
    }
  } else if (kind === "seat") {
    m.box(m.weathered("timber"), 0, h - 0.04, 0, w, 0.08, d);
    for (const x of [-w * 0.42, 0, w * 0.42]) m.box(iron, x, (h - 0.08) / 2, 0, 0.115, h - 0.08, d - 0.04);
  } else if (kind === "stoneTable" || kind === "readingTable") {
    const granite = m.weathered("slate");
    m.contact(0, 0, 0, w * 1.65, d * 1.8);
    m.box(granite, 0, h - 0.05, 0, w, 0.1, d);
    m.box(stone, 0, h - 0.105, 0, w + 0.012, 0.027, d + 0.012);
    for (const sign of [-1, 1]) {
      m.box(stone, sign * w * 0.34, h / 2, 0, 0.16, h - 0.17, 0.54);
      m.box(granite, sign * w * 0.34, 0.062, 0, 0.31, 0.124, 0.72);
    }
    m.box(stone, 0, 0.29, 0, w * 0.68, 0.16, 0.12);
  } else if (kind === "bench" || kind === "table") {
    m.contact(0, 0, 0, w * 1.55, d * 1.88);
    const table = kind === "table";
    m.box(table ? wood : stone, 0, table ? 0.747 : 0.46, 0, w, 0.1, table ? 0.77 : 0.49);
    for (const s of [-1, 1]) {
      m.box(table ? iron : stone, s * w * 0.36, table ? 0.36 : 0.22, 0, 0.16, table ? 0.72 : 0.44, 0.37);
      if (table) {
        m.box(wood, 0, 0.43, s * 0.69, w, 0.072, 0.32);
        for (const a of [-1, 1]) m.box(iron, a * w * 0.36, 0.21, s * 0.69, 0.09, 0.42, 0.28);
      }
    }
    if (!table) {
      const aggregate = m.weathered("slate");
      m.box(stone, 0, 0.68, -0.217, w, 0.35, 0.1, -0.14);
      m.box(aggregate, 0, 0.513, 0.026, w - 0.018, 0.012, 0.408);
      m.box(aggregate, 0, 0.852, -0.241, w - 0.01, 0.023, 0.09, -0.14);
      for (const s of [-1, 1]) {
        m.box(aggregate, s * w * 0.36, 0.04, 0, 0.223, 0.077, 0.415);
        m.box(stone, s * w * 0.36, 0.344, 0, 0.22, 0.147, 0.399);
      }
    }
  }
}
