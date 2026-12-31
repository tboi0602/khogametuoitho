import { interiors, type IndoorKind } from "./interiors";
import {
  flagBase,
  flagBedEdge,
  flagDeckDepth,
  teacherSpot,
  bicyclePose,
  roomsOf,
  main,
  lawns,
  gardens,
  frontage,
  gate,
  grounds,
  guardhouse,
  canteen,
  rear,
  entrance,
  gardenCenter,
  herbBeds,
  origin,
  parkingBays,
  point,
  left,
  stairs,
  shelter,
  football,
  volleyball,
  type Site,
} from "./plan";
import { lunch, stockRack } from "./annexes";
import { bowls, students, urinals, washFloor } from "./washrooms";

type Kind =
  | IndoorKind
  | "meadow"
  | "readingTable"
  | "readingBench"
  | "foliageBed"
  | "palm"
  | "pot"
  | "flagBed"
  | "mentor"
  | "vintageBike"
  | "lectern"
  | "drum"
  | "stools"
  | "desk"
  | "teacher"
  | "bookcase"
  | "bench"
  | "tree"
  | "banana"
  | "shrub"
  | "bougainvillea"
  | "stoneTable"
  | "sprinkler"
  | "flowers"
  | "herbs"
  | "planter"
  | "table"
  | "seat"
  | "pantry"
  | "hammock"
  | "urinal"
  | "toilet"
  | "sink"
  | "goal"
  | "net"
  | "bikeRack"
  | "pole";
export type Fitting = Site & { y: number; w: number; d: number; h: number } & (
    { kind: Kind } | { kind: "garden"; rolling: boolean }
  );

export const rackPosts = [-6.8, 0, 6.8];
export const bicycleRow = (bay: Site): Site => ({ ...point(bay, 0, -1.11), turn: bay.turn });
export const bicycleSpots = Array.from({ length: 15 }, (_, i) => (i - 7) * 0.85).filter((_, i) => i !== 5 && i !== 10);

export function fittings() {
  const pieces: Fitting[] = [];
  function put(kind: Kind, s: Site, x: number, z: number, w: number, d: number, h: number, y = 0) {
    pieces.push({ kind, ...point(s, x, z), turn: s.turn, w, d, h, y });
  }
  pieces.push(...interiors());
  const { scale, x: dx, z: dz } = bicyclePose;
  put("mentor", teacherSpot, 0, 0, 0.46 * scale, 0.36 * scale, 1.663 * scale);
  put("vintageBike", teacherSpot, dx * scale, dz * scale, 0.54 * scale, 1.72 * scale, 1.08 * scale);
  put("lectern", main, 0.78, 7.66, 1, 0.72, 1.25, main.base);
  put("drum", main, -3.61, 3.31, 0.98, 0.91, 1.37, main.base);
  for (let i = 0; i < 7; i++)
    put("stools", main, stairs.center - 0.34, 1.28 - i * 0.48, 0.43, 0.42, i < 4 ? 1.04 : 0.89, main.base);
  const union = roomsOf(left).find((r) => r.purpose === "union")!;
  for (const wing of [left, rear]) {
    for (const part of frontage(wing)) {
      if (part.access || part.width <= 0.9) continue;
      const green = wing === left && Math.abs(point(wing, part.x, 0).z - union.z) < union.width / 2;
      put(green ? "foliageBed" : "flowers", wing, part.x, 5.26, part.width - 0.15, 0.92, green ? 0.91 : 0.046);
    }
  }
  const reading = point(union, 0, 8.39);
  put("readingTable", { ...reading, turn: 0 }, 0, 0, 2.23, 0.945, 0.814);
  for (const s of [-1, 1]) {
    put("palm", union, s * 1.77 - 0.01, 6.74, 0.446, 0.446, 5.78);
    put("readingBench", { ...point(union, s * 1.078, 8.39), turn: s > 0 ? 0 : 2 }, 0, 0, 2.19, 0.54, 0.89);
    put("pot", union, s * 1.54 - 0.08, 4.18, 0.56, 0.56, 1.35, union.y);
    put("pot", main, s * 4.74, 9.56, 0.735, 0.735, 1.49, main.base);
  }
  for (let i = 0; i < 34; i++) {
    put("shrub", origin, 35.16, -31.75 - i * 1.506, 1.19, 1.21, 1.06 + 0.28 * Math.sin(i * 2.461));
  }
  for (const p of lawns) {
    pieces.push({ kind: "garden", turn: 0, ...p, y: 0, h: 0.12 });
    put("sprinkler", origin, p.x, p.z, 0.16, 0.16, 1.39);
  }
  for (const bed of gardens) {
    if (bed.z !== gardens[0].z) continue;
    for (const edge of [-1, 1])
      put("bougainvillea", origin, bed.x + edge * (bed.w / 2 - 0.5), bed.z - bed.d / 2 - 0.54, 0.86, 0.86, 1.55);
  }
  for (const p of herbBeds) put("herbs", { ...p, turn: p.z < gardenCenter.z ? 2 : 0 }, 0, 0, p.w, p.d, 0.28);
  for (const x of [-21, -13, -10.8, -4.3, 3.8, 5.3, 12.7, 19.7, 22.1])
    put("banana", origin, x, 40.6 + Math.sin(x) * 0.59, 0.46, 0.46, 3.4);
  // Separate planted pockets around the hut. The open strip by the counter
  // and the route from the girls' door to the field stay wide enough to walk.
  const grove = (west: number, east: number, near: number, far: number) => {
    put("meadow", origin, (west + east) / 2, (near + far) / 2, east - west, far - near, 0.025);
  };
  const back = canteen.x - canteen.depth / 2,
    front = canteen.x + canteen.depth / 2;
  const end = canteen.z + canteen.width / 2;
  grove(grounds.west, back, 22.1, grounds.south);
  grove(back, front, end, grounds.south);
  grove(front, students.x - students.width / 2, end + 0.75, grounds.south);
  const clump = (x: number, z: number, h: number, n: number) => {
    put("banana", origin, x, z, 0.42, 0.42, h);
    for (let i = 0; i < n; i++) {
      const angle = x + 2.4 * i,
        d = 0.74 + 0.66 * Math.abs(Math.sin(z + i));
      const u = x + Math.cos(angle) * d,
        v = z + Math.sin(angle) * d;
      if (i === 0) put("banana", origin, u, v, 0.286, 0.286, h * 0.63);
      else put("shrub", origin, u, v, 1.02, 1.02, 0.94 + 0.37 * Math.sin(3.68 * i + z));
    }
  };
  for (const [x, z, h] of [
    [-57.3, 30, 3.83],
    [-52.9, 31.6, 3.22],
    [-49.9, 29.23, 2.59],
    [-47.5, 34.1, 4.28],
    [-56.3, 35.7, 4.63],
    [-51.8, 37.3, 4.35],
    [-58.1, 40.79, 3.78],
    [-54.6, 41.4, 2.89],
    [-48.6, 40.5, 3.68],
    [-45.99, 40.2, 4.51],
    [-63.53, 30.83, 3.34],
    [-67.25, 32.58, 4.05],
    [-64.84, 36.35, 3.8],
    [-63.24, 41.1, 3.66],
    [-67.59, 41.36, 4.35],
    [-72.81, 40.2, 4.23],
    [-77.39, 41.29, 3.28],
    [-79.6, 36.72, 4.05],
    [-74.84, 34.5, 4.16],
    [-80.29, 30.13, 4.62],
    [-76.16, 28.44, 3.43],
    [-72.97, 26.05, 3.64],
    [-79.41, 24.74, 2.78],
  ])
    clump(x, z, h, 5);
  for (const [x, z] of [
    [-55.22, 28.62],
    [-54.01, 28.16],
    [-51.62, 28.49],
    [-47.6, 37.14],
    [-53.7, 34.26],
    [-50, 33.69],
    [-57.51, 33.36],
    [-62.67, 35.76],
    [-66, 41.32],
    [-70.51, 40.35],
    [-81, 27.7],
    [-78, 32.2],
    [-76.7, 38.48],
    [-73.8, 30.08],
    [-74.45, 29.86],
  ])
    put("shrub", origin, x, z, 1.25, 1.25, 0.86 + Math.cos(x * 3.23) * 0.39);
  put("stoneTable", shelter, 0, 1.16, 1.95, 0.89, 0.82);
  for (const side of [-1, 1]) {
    const seat = point(shelter, 0, 1.16 + side * 1.23);
    put("bench", { ...seat, turn: side > 0 ? 2 : 0 }, 0, 0, 2.06, 0.51, 0.86);
  }
  // Stone table + 2 long stone benches in front of the East main-building lawn beside the portico stairs
  const frontStoneSet: Site = { x: 11.8, z: 16.2, turn: 0 };
  put("stoneTable", frontStoneSet, 0, 0, 2.05, 0.9, 0.82);
  for (const side of [-1, 1]) {
    put("bench", { ...point(frontStoneSet, 0, side * 1.32), turn: side > 0 ? 2 : 0 }, 0, 0, 2.15, 0.52, 0.86);
  }
  const almond = (x: number, z: number) => put("tree", origin, x, z, 1.85, 1.85, 12);
  // The two mature trees stand clear of both pitches and the parking roof.
  for (const z of [-48, 15]) put("tree", origin, -46.1, z, 1.85, 1.85, 17);
  for (const x of [-12.2, -3.2, 3.2, 16.4, 24.2, 33]) almond(x, rear.z + 7.8);
  for (const side of [-1, 1]) {
    // Keep the walkable strip between the curved beds and the first tree row.
    const f = flagBase,
      count = 16;
    for (let i = 0; i < count; i++) {
      const z = ((i + 0.5) / count - 0.5) * f.d;
      const edge = flagBedEdge(z);
      const inner = Math.abs(z) < flagDeckDepth / 2 ? f.deck / 2 : f.stair / 2;
      put("flagBed", origin, f.x + (side * (edge + inner)) / 2, f.z + z, edge - inner, f.d / count, 0.53);
    }
    almond(side * 6.11, -4.29);
    put("planter", origin, side * (entrance.width / 2 + 0.84), 19.66, 1, 1, 1);
    for (const [x, z] of [
      [side < 0 ? 13.68 : 22.4, 8.4],
      [9, 8.4],
      [6.1, 1.45],
      [side < 0 ? 14.18 : 19.5, 1],
      [side < 0 ? 15.1 : 22, -11],
      [7.71, -11.56],
      [8, -31],
      [side < 0 ? 14.6 : 21, -31],
    ])
      almond(side * x, z);
    for (const z of [6.8, -13.55, -32.65]) put("bench", { ...origin, turn: 2 }, side * 8.7, -z, 2.1, 0.51, 0.86);
  }
  almond(22, -38);
  for (const z of [-57, -69]) almond(grounds.east + 5.5, z);
  for (let x = -79; x <= 33; x += 10) almond(x, grounds.north - 5.5);
  for (let z = -98; z <= 36; z += 11) almond(grounds.west - 5.5, z);
  for (const z of [-84, -38, -7, 6, 18, 31]) almond(33, z);
  for (const x of [-16, 16]) put("tree", origin, x, 42.45, 1.85, 1.85, 17);
  put("stoneTable", canteen, lunch.x, lunch.z, lunch.width, 0.89, lunch.height, canteen.base);
  for (const s of [-1, 1])
    put("seat", canteen, lunch.x, lunch.z + s * lunch.bench, lunch.width, 0.42, 0.46, canteen.base);
  put("pantry", canteen, stockRack.x, stockRack.z, stockRack.w, stockRack.d, stockRack.h, canteen.base);
  put("hammock", canteen, lunch.x, lunch.hammock, lunch.stand, 1.31, 1.65, canteen.base);
  put("bench", { ...point(guardhouse, -1.95, -0.08), turn: 0 }, 0, 0, 1.82, 0.55, 0.85, guardhouse.base);
  for (const toilet of bowls) put("toilet", toilet, 0, 0, 0.49, 0.73, 0.84, washFloor);
  for (const fixture of urinals) put("urinal", fixture, 0, 0, 0.45, 0.42, 1.22, washFloor);
  put("sink", students, 0, students.depth / 2 + 0.48, 7.65, 0.73, 0.88, washFloor);
  put("teacher", guardhouse, 1.48, 0.05, 0.77, 1.5, 0.82, guardhouse.base);
  for (const turn of [0, 2] as const) put("goal", { ...football, turn }, 0, -20, 4.15, 1.4, 2.24);
  put("net", volleyball, 0, 0, 0.11, 11, 2.43);
  for (const bay of parkingBays) put("bikeRack", bay, 0, 0, 14, 5.9, 2.8);
  for (const s of [-1, 1]) put("pole", origin, gate.x - 0.26, gate.z + s * gate.shared, 0.9, 0.9, 6);
  return pieces;
}
