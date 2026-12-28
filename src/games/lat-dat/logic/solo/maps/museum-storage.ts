import { piece, type Piece } from "./arena";
import type { MuseumSpec, Point3 } from "./museum";
import { ARCH_H, F1_H, FLOOR2_Y, ROOF_Y } from "./museum-heights";

export const DRAWERS = 4;
export const DRAWER_TRAVEL = 0.44;
export type SearchPlace = Point3 & { kind: "cabinet" | "counter" | "table" | "toilet"; name: string; room: string };
export function storeX(spec: MuseumSpec) { return Math.round(spec.wingX * 0.54 * 2) / 2; }

const cache = new WeakMap<MuseumSpec, SearchPlace[]>();
/** Interaction coordinates are on the accessible face of the object. */
export function searchPlaces(spec: MuseumSpec) {
  const cached = cache.get(spec);
  if (cached) return cached;
  const { halfD, wingX, kitchen, dining, wc } = spec;
  const places: SearchPlace[] = [];
  for (const side of [-1, 1]) {
    const room = side < 0 ? "Kho Tây Bắc" : "Kho Đông Bắc";
    for (const dx of [-1.75, 1.75]) {
      places.push({ kind: "cabinet", name: "Tủ hồ sơ", room, x: side * storeX(spec) + dx, y: 0, z: -halfD - 5.8 });
    }
    places.push({ kind: "cabinet", name: "Tủ hồ sơ", room: "Ban công Bắc · T2",
      x: side * (wingX - 1.6), y: FLOOR2_Y, z: -halfD + 0.95 });
  }
  places.push({kind: "cabinet", name: "Tủ hồ sơ", room: "Phòng Tây Nam · T2",
    x: -wingX - 1.65, y: FLOOR2_Y, z: spec.upperArchSouthZ + 1.15});
  places.push({kind: "cabinet", name: "Tủ hồ sơ", room: "Phòng ăn",
    x: dining.table.x + 2.4, y: 0, z: dining.minZ + 0.98});
  places.push({kind: "counter", name: "Bàn bếp", room: "Bếp", x: (kitchen.maxX + kitchen.minX) / 2 - 0.6,
    y: 0, z: kitchen.minZ + 1.2});
  places.push({kind: "table", name: "Bàn ăn", room: "Phòng ăn", x: dining.table.x - dining.table.w / 2 - 0.06,
    y: 0, z: dining.table.z});
  for (const stall of wc.stalls) {
    places.push({kind: "toilet", name: "Bồn cầu", room: "Nhà vệ sinh", x: wc.maxX - 1.58, y: 0, z: stall.z});
  }
  cache.set(spec, places);
  return places;
}

export function nearestSearch(spec: MuseumSpec, pos: Point3) {
  let best = -1, distance = 1.65;
  searchPlaces(spec).forEach((place, index) => {
    if (Math.abs(pos.y - place.y - 0.72) > 1.3) return;
    if (place.kind === "cabinet" && pos.z < place.z - 0.15) return;
    const d = Math.hypot(pos.x - place.x, pos.z - place.z);
    if (d < distance) { best = index; distance = d; }
  });
  return best;
}

export function nearMainGate(spec: MuseumSpec, p: Point3) {
  return p.y < spec.exitGate.maxY && Math.abs(p.x) < spec.exitGate.halfW &&
    p.z >= spec.halfD - 2.8 && p.z <= spec.halfD + 0.15;
}

/** The same wall segments, doorways and solid cabinets feed Rapier and Three.js. */
export function storagePieces(spec: MuseumSpec): Piece[] {
  const { halfW, halfD } = spec;
  const offset = storeX(spec);
  const pieces: Piece[] = [];
  let start = -halfW - 0.8;
  const wallTo = (end: number) => {
    pieces.push(piece("steel", [(start + end) / 2, ROOF_Y / 2, -halfD - 0.4], [end - start, ROOF_Y, 0.8]));
  };
  for (const x of [-offset, offset]) {
    wallTo(x - 1.8);
    start = x + 1.8;
    pieces.push(
      piece("steel", [x, (ARCH_H + ROOF_Y) / 2, -halfD - 0.4], [3.6, ROOF_Y - ARCH_H, 0.8]),
      piece("plaza", [x, -0.4, -halfD - 3.8], [8, 0.8, 6.8]),
      piece("roof", [x, F1_H + 0.2, -halfD - 3.9], [8, 0.4, 6.4]),
      piece("stone", [x, F1_H / 2, -halfD - 6.95], [8, F1_H, 0.5]),
    );
    for (const side of [-1, 1]) {
      pieces.push(piece("stone", [x + 3.75 * side, F1_H / 2, -halfD - 3.75], [0.5, F1_H, 5.9]));
    }
  }
  wallTo(halfW + 0.8);
  for (const p of searchPlaces(spec)) {
    if (p.kind === "cabinet") pieces.push(piece("cargo", [p.x, p.y + 0.8, p.z - 0.4], [1.72, 1.6, 0.8]));
  }
  return pieces;
}
