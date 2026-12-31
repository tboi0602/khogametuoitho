import { point, rear, type Site } from "./plan";
import type { Build } from "./structures";

export type Washroom = Site & { staff: boolean; width: number; depth: number; title: string };
export const washFloor = 0.13;
export const students: Washroom = {
  title: "WC học sinh",
  x: -37.3,
  z: 35.4,
  turn: 2,
  width: 12,
  depth: 12,
  staff: false,
};
export const teachers: Washroom = {
  title: "WC giáo viên",
  x: -35.45,
  z: rear.z - 1.2,
  turn: 1,
  width: 5.2,
  depth: 3.6,
  staff: true,
};
export const restrooms = [students, teachers];
export const boysSide = -1;
export const sides = [-1, 1] as const;
// Leave a recess to the left of the boys' entry for cubicles facing the wash trough.
const sideDoorOffset = (s: Washroom, side: number) => s.depth / 2 - (side === boysSide ? 3.55 : 1.15);
// +z of each door points outwards. Only staff enter through the front.
export function washDoor(s: Washroom, side: number) {
  if (s.staff) return fixture(s, side * 1.3, s.depth / 2, 0);
  return fixture(s, (side * s.width) / 2, side * sideDoorOffset(s, side), side);
}

export function restroomParts(add: Build) {
  for (const s of restrooms) {
    const w = s.width / 2,
      d = s.depth / 2;
    add(s, 0, 0, 0.57, s.width, washFloor, s.depth + 1.14, "floor");
    add(s, 0, 3.15, 0, s.width + 0.45, 0.18, s.depth + 0.46, "barrier");
    add(s, 0, washFloor, -d, s.width, 3.1, 0.15, "plaster");
    add(s, 0, washFloor, 0, 0.14, 3.1, s.depth, "cream");
    if (!s.staff) add(s, 0, washFloor, d, s.width, 3.1, 0.15, "plaster");
    for (const side of sides) {
      const door = washDoor(s, side);
      if (s.staff) add(s, side * w, washFloor, 0, 0.15, 3.1, s.depth, "plaster");
      else add(door, 0, 0, 0.35, 1.68, washFloor, 0.85, "floor");
      const half = s.staff ? w / 2 : d;
      const offset = s.staff ? 0 : sideDoorOffset(s, side);
      for (const sign of sides) {
        const span = half + sign * offset - 0.63;
        add(door, sign * (0.63 + span / 2), washFloor, 0, span, 3.1, 0.15, "plaster");
      }
      add(door, 0, 2.49, 0, 1.26, 0.74, 0.15, "plaster");
    }
  }
  add(teachers, -3.07, 0, -0.36, 0.91, 0.128, 0.98, "stone");
  add(teachers, -2.74, 0.13, -0.36, 0.084, 0.91, 0.084, "barrier");
  for (const row of urinalRows) {
    for (const [i, urinal] of row.entries()) {
      // The entrance row has one extra screen at the doorway for privacy.
      if (i === row.length - 1 && row !== entranceRow) continue;
      add(urinal, spacing / 2, washFloor + 0.22, 0.135, 0.066, 1.37, 0.72, "partition");
      add(urinal, spacing / 2, washFloor + 0.22, 0.509, 0.072, 1.37, 0.04, "leaf");
    }
  }
  for (const stall of stalls) {
    for (const side of sides) add(stall, side * 0.67, washFloor, 0, 0.058, 2.04, 1.78, "partition");
    add(stall, 0.55, washFloor, 0.855, 0.22, 2.04, 0.08, "partition");
  }
}

function fixture(s: Site, x: number, z: number, turn: number): Site {
  return { ...point(s, x, z), turn: ((s.turn + turn) % 4) as Site["turn"] };
}
export const stalls = [
  ...[-5.05, -3.64].map((x) => fixture(students, x, -students.depth / 2 + 0.97, 0)),
  ...[2.69, 4.1, 5.51].map((inset) => fixture(students, 5.03, students.depth / 2 - inset, 3)),
  fixture(students, 1.74, -students.depth / 2 + 0.97, 0),
];
export const bowls = [
  ...stalls.map((site) => fixture(site, 0, -0.45, 0)),
  ...sides.map((sign) => fixture(teachers, 1.3 * sign, -1.18, 0)),
];
const spacing = 0.95;
const inset = 0.275;
// Each row runs along its own local +x so partitions sit between bowls on either wall.
const entranceRow = Array.from({ length: 7 }, (_, i) =>
  fixture(students, -students.width / 2 + inset, students.depth / 2 - 0.85 - i * spacing, 1),
);
export const urinalRows = [
  ...[-4.18, 0.59].map((start) =>
    Array.from({ length: 4 }, (_, i) => fixture(students, -inset, start + i * spacing, 3)),
  ),
  entranceRow,
];
export const urinals = urinalRows.flat();
