import { counterSnacks, stockPantry, serveNoodles } from "./canteen-food";
import { palmRoof } from "./palm-hut";
import { guardhouse, services } from "../../../../logic/solo/maps/school/plan";
import { lookout, shop, pantry, lunch } from "../../../../logic/solo/maps/school/annexes";
import type { CampusMesh } from "./campus-mesh";

const jade = "#245759",
  iron = "#35494c";

function guardWindow(m: CampusMesh) {
  const { z, w, bottom, h } = lookout;
  const x = -guardhouse.width / 2;
  for (const side of [-1, 1]) {
    m.box(jade, x, bottom + h / 2, z + (side * w) / 2, 0.24, h, 0.076);
    m.box(jade, x, bottom + h / 2 + (side * h) / 2, z, 0.24, 0.075, w + 0.12);
  }
  m.box("#ffe7ae", x, bottom - 0.06, z, 0.39, 0.089, w + 0.22);
  for (let i = -4; i <= 4; i++) m.box(jade, x, bottom + h / 2, z + (i * w) / 10, 0.035, h, 0.033);
  m.box(jade, x - 0.025, bottom + 0.49, z, 0.034, 0.035, w);
}

function servingCounter(m: CampusMesh) {
  const wood = m.weathered("timber");
  for (const { x, z, w, d } of shop) {
    m.box("#397b70", x, 0.518, z, w - 0.045, 1.036, d - 0.045);
    m.box(wood, x, 1.045, z, w, 0.07, d);
    const long = w > d,
      span = Math.max(w, d);
    for (let t = -span / 2 + 0.08; t < span / 2; t += 0.144) {
      m.box("#28685e", x + (long ? t : w / 2 - 0.019), 0.52, z + (long ? d / 2 - 0.019 : t), 0.022, 0.97, 0.022);
    }
  }
  counterSnacks(m);
}

function pantryShelves(m: CampusMesh) {
  for (const x of [pantry.door - pantry.gap / 2, pantry.door + pantry.gap / 2])
    m.box(jade, x, 1.16, pantry.z, 0.085, 2.32, 0.17);
  m.box(jade, pantry.door, 2.3, pantry.z, pantry.gap + 0.1, 0.11, 0.17);
  stockPantry(m);
}

function hammock(m: CampusMesh) {
  const { x, hammock: z } = lunch;
  const fabric = (u: number, v: number): [number, number, number] => [
    x + u * (lunch.stand / 2 - 0.56),
    0.48 + u * u * 0.66 + v * v * 0.24,
    z + v * (0.61 - 0.43 * u * u),
  ];
  for (const s of [-1, 1]) {
    const foot = x + s * (lunch.stand / 2 - 0.05);
    m.rod(iron, [foot, 0, z], [foot, 1.66, z], 0.054);
    m.rod(iron, [foot, 0.05, z - 0.64], [foot, 0.05, z + 0.64], 0.055);
    for (const v of [-1, 1]) m.rod(iron, [foot, 0.05, z + v * 0.61], [foot, 0.67, z], 0.028);
    for (let i = -3; i <= 3; i++) m.rod("#dbc18e", [foot, 1.58, z], fabric(s, i / 3), 0.013);
  }
  for (let i = -9; i <= 9; i++) {
    const v = i / 9;
    const color = Math.abs(i) === 9 ? "#ba7d3e" : i % 3 ? "#2c756a" : "#519785";
    for (let j = -10; j < 10; j++) m.rod(color, fabric(j / 10, v), fabric((j + 1) / 10, v), 0.048);
  }
}

export function serviceDetails(m: CampusMesh, roof: (m: CampusMesh, width: number, y: number, depth: number) => void) {
  for (const s of services) {
    m.at(s, s.base);
    if (s !== guardhouse) {
      palmRoof(m);
      servingCounter(m);
      pantryShelves(m);
      hammock(m);
      serveNoodles(m);
      continue;
    }
    const b = s.depth / 2;
    m.box("#ffedc2", 0, 3.25, 0, s.width + 0.58, 0.21, s.depth + 0.64);
    for (const side of [-1, 1]) {
      m.box(jade, side * 0.87, 1.25, b, 0.095, 2.5, 0.23);
      for (let i = 0; i < 6; i++) m.box(jade, side * (1 + i * 0.26), 1.75, b, 0.035, 1.5, 0.13);
    }
    guardWindow(m);
    roof(m, s.width + 1, 3.32, s.depth + 1.05);
  }
}
