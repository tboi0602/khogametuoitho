import { bicycle } from "./bicycle";
import { bicycleRow, bicycleSpots, rackPosts, type Fitting } from "../../../../logic/solo/maps/school/fittings";
import type { CampusMesh } from "./campus-mesh";
import { football, volleyball } from "../../../../logic/solo/maps/school/plan";

const white = "#fff6d8",
  steel = "#355762";

export function courts(m: CampusMesh) {
  m.at(football);
  for (const s of [-1, 1]) {
    m.box(white, s * 11, 0.021, 0, 0.095, 0.013, 39);
    m.box(white, 0, 0.021, s * 19.5, 22, 0.013, 0.095);
    m.box(white, 0, 0.021, s * 14, 10, 0.013, 0.095);
    for (const t of [-1, 1]) m.box(white, t * 5, 0.021, s * 16.75, 0.095, 0.013, 5.5);
  }
  m.box(white, 0, 0.021, 0, 22, 0.013, 0.095);
  for (let i = 0; i < 48; i++) {
    const a = (Math.PI * i) / 24;
    m.box(white, Math.sin(a) * 3.8, 0.021, Math.cos(a) * 3.8, 0.51, 0.013, 0.087, 0, 0, a);
  }
  m.at(volleyball);
  m.box(m.weathered("slate"), 0, -0.017, 0, 21, 0.1, 13);
  m.box("#486792", 0, 0.041, 0, 0.095, 0.01, 9);
  for (const s of [-1, 1]) {
    m.box("#486792", 0, 0.041, s * 4.5, 18, 0.01, 0.095);
    for (const k of [3, 9]) m.box("#486792", s * k, 0.041, 0, 0.095, 0.01, 9);
  }
  m.at();
}

// Net rows wrap over the top bar, then drop behind the goal line.
// The middle of each cord sags towards the rear between the two support frames.
function goalNet(m: CampusMesh) {
  type Knot = [number, number, number];
  const twine = "#e8e9d6";
  const rear = (u: number, v: number): Knot => [
    2 * u,
    0.045 + 2.115 * v - 0.087 * (1 - u * u) * v,
    -0.82 + 0.53 * v - 0.126 * (1 - u * u) * Math.sin(v * Math.PI),
  ];
  const lid = (u: number, v: number): Knot => [
    2 * u,
    2.22 - 0.06 * v - (1 - u * u) * 0.087 * v - 0.036 * Math.sin(Math.PI * v),
    0.5 - 0.79 * v,
  ];
  function mesh(cols: number, rows: number, knot: (u: number, v: number) => Knot) {
    for (let i = 0; i <= cols; i++)
      for (let j = 0; j <= rows; j++) {
        const here = knot(i / cols, j / rows);
        if (i < cols) m.rod(twine, here, knot((i + 1) / cols, j / rows), 0.005);
        if (j < rows) m.rod(twine, here, knot(i / cols, (j + 1) / rows), 0.005);
      }
  }
  mesh(28, 15, (u, v) => rear(2 * u - 1, v));
  mesh(28, 6, (u, v) => lid(2 * u - 1, v));
  for (const s of [-1, 1]) {
    const x = s * 2;
    m.rod(white, [x, 0, 0.5], [x, 2.23, 0.5], 0.058);
    m.rod(white, [x, 2.22, 0.5], rear(s, 1), 0.042);
    m.rod(white, rear(s, 1), rear(s, 0), 0.033);
    m.rod(white, [x, 0.045, 0.5], rear(s, 0), 0.035);
    mesh(6, 15, (u, v) => [x, 0.045 + v * (2.175 - 0.06 * u), 0.5 - (1.32 - 0.53 * v) * u]);
  }
  m.rod(white, [-2.04, 2.22, 0.5], [2.04, 2.22, 0.5], 0.06);
  m.rod(white, rear(-1, 0), rear(1, 0), 0.034);
}

export function sports(m: CampusMesh, p: Fitting) {
  m.at(p);
  if (p.kind === "bikeRack") {
    m.box("#a49f86", 0, 0, 0, p.w, 0.053, p.d);
    for (const s of [-1, 1]) {
      m.box("#789d8b", 0, 3.16, s * 1.57, 14, 0.095, 3.24, s * 0.227);
      for (let j = 0; j < 58; j++) m.box("#a6bda1", j * 0.24 - 6.86, 3.224, s * 1.57, 0.051, 0.042, 3.24, s * 0.227);
      m.box("#47675f", 0, 2.76, s * 3.12, 14, 0.14, 0.12);
      for (const x of rackPosts) {
        m.box(steel, x, 1.39, s * 2.58, 0.1, 2.78, 0.1);
        m.rod(steel, [x, 2.79, s * 3.09], [x, 3.46, 0], 0.064);
        m.rod(steel, [x, 2.77, s * 1.72], [x, 3.46, 0], 0.037);
        m.rod(steel, [x, 2.13, s * 2.58], [x, 2.77, s * 1.69], 0.038);
        m.box(steel, x, 2.76, 0, 0.083, 0.09, 5.29);
      }
    }
    m.box("#376552", 0, 3.55, 0, 14, 0.14, 0.22);
    if (p.turn === 1 && Math.abs(p.z) < 7) m.sign("NHÀ XE HỌC SINH", -3.35, 2.49, 2.67, 2.86, 0.38);
    m.at(bicycleRow(p));
    bicycleSpots.forEach((x, j) => bicycle(m, x, ["#b34131", "#609797", "#e19a3c", "#25485c"][j % 4], j % 3 === 1));
  } else if (p.kind === "net") {
    for (const s of [-1, 1]) m.rod("#176088", [0, 0, s * 5.5], [0, 2.59, s * 5.5], 0.065);
    for (let i = 0; i <= 68; i++) m.box(steel, 0, 1.97, (i - 34) * 0.16, 0.013, 0.92, 0.013);
    for (let j = 0; j < 7; j++) m.box(steel, 0, 1.51 + j * 0.145, 0, 0.013, 0.013, 11);
    m.box(white, 0, 2.43, 0, 0.06, 0.086, 11);
  } else if (p.kind === "goal") goalNet(m);
}
