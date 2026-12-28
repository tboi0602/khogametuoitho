import type { Vec } from "../../math";
import type { MuseumSize } from "../../mode";
import { piece, type Arena, type Piece } from "./arena";
import { ARCH_H, FLOOR2_Y, ROOF_Y, F1_H } from "./museum-heights";
import { storagePieces } from "./museum-storage";
import { ARTWORKS, type ArtworkSpec } from "../museum/artworks";

export type Flat = { x: number; z: number };
export type Point3 = { x: number; y: number; z: number };

export const HEIST_TIME = 210; // 3 minutes 30 seconds
export const PICKPOCKET_RANGE = 4.2;
export const PICKPOCKET_TIME = 2.0;
export const DEFAULT_POLICE = 1;
export const DEFAULT_PAINTINGS = 4;
export const POLICE_OPTIONS = [1, 2, 3] as const;
export const PAINTING_OPTIONS = [3, 4, 5, 6] as const;

export { FLOOR2_Y, ROOF_Y, F1_H };

export const MUSEUM_SIZE_META: Record<MuseumSize, { label: string; scale: number; visitors: number; hint: string }> = {
  small: { label: "Nhỏ", scale: 1.24, visitors: 10, hint: "2–3 người" },
  medium: { label: "Vừa", scale: 1.56, visitors: 15, hint: "4–7 người" },
  large: { label: "Lớn", scale: 1.9, visitors: 20, hint: "7–10 người" },
};

export type MuseumArtworkPlacement = ArtworkSpec & {
  at: readonly [number, number, number];
  viewAt: readonly [number, number, number];
};

export type MuseumSeat = {
  id: number;
  kind: "toilet" | "bench" | "chair";
  /** World seat surface point [x, floorY, z] where a player sits. */
  at: Vec;
  /** Direction the seated character faces (radians around +Y; 0 faces +Z). */
  yaw: number;
};

export type WcStall = {
  id: number;
  z: number;
  minZ: number;
  maxZ: number;
  doorHalfW: number;
  doorAt: Point3;
  hingeAt: Point3;
};

export type MuseumSpec = {
  size: MuseumSize;
  scale: number;
  visitorCount: number;
  hallW: number;
  hallD: number;
  halfW: number;
  halfD: number;
  wingX: number;
  wingCenterX: number;
  wingW: number;
  doorNorthZ: number;
  doorSouthZ: number;
  upperArchNorthZ: number;
  upperArchSouthZ: number;
  southBridgeD: number;
  pedX: number;
  pedZ: number;
  catPedZ: number;
  stair: {
    xOffset: number;
    width: number;
    zBottom: number;
    zTop: number;
    run: number;
    rise: number;
    thick: number;
    pitch: number;
    length: number;
  };
  /** Dedicated Separate Prison Annex Building outside the West Gallery Wall, reached via a Security Corridor. */
  jail: {
    corridorZ: number;
    corridorXStart: number; // -halfW (gallery doorway)
    corridorXEnd: number; // -halfW - 4.0 (annex entry)
    annexMinX: number; // -halfW - 14.4
    annexMaxX: number; // -halfW - 4.0
    annexMinZ: number;
    annexMaxZ: number;
    barsX: number; // -halfW - 8.4
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    maxY: number;
    inside: Vec;
    door: Point3;
    release: Vec;
    vestibuleMinX: number;
    vestibuleMaxX: number;
  };
  exitGate: {
    x: number;
    y: number;
    z: number;
    halfW: number;
    minZ: number;
    maxY: number;
  };
  /** Outdoor South Courtyard & Escape Street with parked Getaway Cargo Truck! */
  truck: {
    x: number;
    z: number;
    loadAt: Vec;
    exitX: number;
    plazaMaxZ: number;
    roadMaxZ: number;
  };
  /** Spacious WC Restroom Annex off the East Wall (open archway, NO main door; 3 private stalls with swinging doors!). */
  wc: {
    z: number;
    minX: number; // halfW
    maxX: number; // halfW + 8.6
    minZ: number;
    maxZ: number;
    archHalfW: number;
    stallFrontX: number;
    stalls: readonly WcStall[];
  };
  /** Royal Dining Hall (Phòng Ăn) Annex off the East South Wall! */
  dining: {
    z: number;
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    archHalfW: number;
    table: { x: number; z: number; w: number; d: number };
  };
  /** Museum Kitchen (Nhà Bếp) connected directly off the East wall of the Royal Dining Hall! */
  kitchen: {
    z: number;
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    archHalfW: number;
  };
  /** Vibrant Interactive Disco Dance Floor moved UPSTAIRS to Tầng 2 East Gallery right beside the paintings! */
  dance: {
    y: number;
    x: number;
    z: number;
    floorMinX: number;
    floorMaxX: number;
    floorMinZ: number;
    floorMaxZ: number;
  };
  /** Tầng 2 West Cafe Tables (solid colliders + visuals). */
  cafeTables: readonly { x: number; z: number }[];
  /** All interactive seats (3 large WC toilets + 4 velvet benches + 4 dining chairs + 2 T2 cafe chairs). */
  seats: readonly MuseumSeat[];
  artworks: readonly MuseumArtworkPlacement[];
  policeStarts: readonly Vec[];
  thiefStarts: readonly Vec[];
  /** Dedicated well-spaced gallery spawns for visitor NPCs (completely disjoint from player spawns!). */
  npcStarts: readonly Vec[];
};

const specCache = new Map<MuseumSize, MuseumSpec>();

/** Build complete parametric 2-floor museum + separate annex prison geometry for `small` / `medium` / `large`. */
export function museumSpec(size: MuseumSize = "medium"): MuseumSpec {
  const cached = specCache.get(size);
  if (cached) return cached;

  const meta = MUSEUM_SIZE_META[size];
  const s = meta.scale;
  const hallW = Math.round(36 * s * 2) / 2;
  const hallD = Math.round(28 * s * 2) / 2;
  const halfW = hallW / 2;
  const halfD = hallD / 2;
  const wingX = Math.round(9.2 * s * 2) / 2;
  const wingW = halfW - wingX;
  const wingCenterX = wingX + wingW / 2;

  // Grand Dual Staircases sit FLUSH against the wing partition walls (eliminating narrow dead-end crevices!)
  const stairRun = 13.4;
  const stairWidth = 2.6;
  const stairXOffset = wingX - 0.24 - stairWidth / 2;
  const stairZTop = -(halfD - 7.0);
  const stairZBottom = stairZTop + stairRun;
  const stair = {
    xOffset: stairXOffset,
    width: stairWidth,
    zBottom: stairZBottom,
    zTop: stairZTop,
    run: stairRun,
    rise: FLOOR2_Y,
    thick: 0.4,
    pitch: Math.atan2(FLOOR2_Y, stairRun),
    length: Math.hypot(stairRun, FLOOR2_Y),
  };

  // Symmetrical interior doorways between Central Hall and West/East Wings
  const doorNorthZ = Math.round((-halfD + 4.5) * 2) / 2;
  const doorSouthZ = Math.round(halfD * 0.44 * 2) / 2;
  const upperArchNorthZ = Math.round(-halfD * 0.14 * 2) / 2;
  const upperArchSouthZ = Math.round(halfD * 0.56 * 2) / 2;
  const southBridgeD = 5.6;

  // Artifact pedestals: 2 in T1 Grand Hall, 1 in T1 North Sculpture Hall, 1 on T2 South Treasure Bridge!
  const pedX = Math.max(3.4, Math.round(wingX * 0.34 * 2) / 2);
  const pedZ = Math.round(Math.max(stairZBottom + 3.4, halfD * 0.26) * 2) / 2;
  const catPedZ = Math.round((-halfD + 3.8) * 2) / 2;

  // Dedicated Separate Prison Annex Building OUTSIDE the West Gallery Wall (x < -halfW)!
  const corridorZ = Math.round((halfD - 4.8) * 2) / 2;
  const corridorXStart = -halfW;
  const corridorXEnd = -halfW - 4.0;
  const annexMaxX = corridorXEnd;
  const annexMinX = corridorXEnd - 10.4;
  const annexMinZ = corridorZ - 4.6;
  const annexMaxZ = corridorZ + 4.6;
  const barsX = corridorXEnd - 4.4;
  const jail = {
    corridorZ,
    corridorXStart,
    corridorXEnd,
    annexMinX,
    annexMaxX,
    annexMinZ,
    annexMaxZ,
    barsX,
    minX: annexMinX + 0.3,
    maxX: barsX - 0.2,
    minZ: annexMinZ + 0.3,
    maxZ: annexMaxZ - 0.3,
    maxY: 3.4,
    inside: [annexMinX + 3.0, 0, corridorZ] as Vec,
    door: { x: barsX + 0.45, y: 0, z: corridorZ },
    release: [corridorXEnd - 2.0, 0, corridorZ] as Vec,
    vestibuleMinX: barsX + 0.2,
    vestibuleMaxX: annexMaxX - 0.2,
  };

  const exitGate = {
    x: 0,
    y: 0,
    z: halfD - 0.5,
    halfW: 2.4,
    minZ: halfD - 1.85,
    maxY: 3.2,
  };
  const truck = {
    x: 0,
    z: halfD + 9.8,
    loadAt: [0, 0, halfD + 7.4] as Vec,
    exitX: 46,
    plazaMaxZ: halfD + 7.5,
    roadMaxZ: halfD + 14.4,
  };

  // All 12 treasures (8 paintings + 4 disappearing 3D artifacts) across themed rooms on BOTH floors!
  const northArtZ = Math.round(-halfD * 0.54 * 2) / 2;
  const southArtZ = Math.round(halfD * 0.42 * 2) / 2;
  const upperArtZ = Math.round(halfD * 0.22 * 2) / 2;
  const upperNorthArtZ = Math.round(-halfD * 0.54 * 2) / 2;
  const southBridgeZ = halfD - southBridgeD / 2;

  // 1. Extra-Spacious WC Restroom Annex (11.4m × 11.6m — open archway, NO outer door; 3 huge 3.8m×3.8m private stalls!)
  const wcZ = Math.round(-halfD * 0.25 * 2) / 2;
  const wcMinX = halfW;
  const wcMaxX = halfW + 11.4;
  const wcMinZ = wcZ - 5.8;
  const wcMaxZ = wcZ + 5.8;
  const stallFrontX = wcMaxX - 3.8;
  const stallCenters = [wcZ - 3.8, wcZ, wcZ + 3.8];
  const stallDoorHalfW = 0.84;
  const wc = {
    z: wcZ,
    minX: wcMinX,
    maxX: wcMaxX,
    minZ: wcMinZ,
    maxZ: wcMaxZ,
    archHalfW: 1.65,
    stallFrontX,
    stalls: stallCenters.map((sz, i): WcStall => ({
      id: i,
      z: sz,
      minZ: sz - 1.9,
      maxZ: sz + 1.9,
      doorHalfW: stallDoorHalfW,
      doorAt: { x: stallFrontX, y: 0, z: sz },
      hingeAt: { x: stallFrontX, y: 0, z: sz - stallDoorHalfW },
    })),
  };

  // 2. Grand Royal Dining Hall (12.4m × 11.6m) + Spacious Museum Kitchen (10.6m × 11.6m)!
  const diningZ = Math.round((halfD - 5.6) * 2) / 2;
  const diningMinX = halfW;
  const diningMaxX = halfW + 12.4;
  const diningCX = (diningMinX + diningMaxX) / 2;
  const dining = {
    z: diningZ,
    minX: diningMinX,
    maxX: diningMaxX,
    minZ: diningZ - 5.8,
    maxZ: diningZ + 5.8,
    archHalfW: 1.85,
    table: { x: diningCX, z: diningZ, w: 5.4, d: 2.0 },
  };
  const kitchen = {
    z: diningZ,
    minX: diningMaxX,
    maxX: diningMaxX + 10.6,
    minZ: diningZ - 5.8,
    maxZ: diningZ + 5.8,
    archHalfW: 2.0,
  };

  // 3. Large Upstairs Disco Dance Floor (6.2m × 6.2m!) on Tầng 2 East Gallery right beside Artwork #5!
  const danceX = wingX + 3.8;
  const dance = {
    y: FLOOR2_Y,
    x: danceX,
    z: upperArtZ,
    floorMinX: danceX - 3.1,
    floorMaxX: danceX + 3.1,
    floorMinZ: upperArtZ - 3.1,
    floorMaxZ: upperArtZ + 3.1,
  };

  // 4. Cozy Cafe Tables on Tầng 2 West Gallery Lounge
  const cafeTables = [
    { x: -wingX - 2.3, z: upperArtZ - 2.6 },
    { x: -wingX - 2.3, z: upperArtZ + 2.6 },
  ] as const;

  // Interactive seats: 3 big WC toilets + 4 velvet benches + 6 dining chairs + 2 T2 cafe chairs!
  const seats: readonly MuseumSeat[] = [
    { id: 0, kind: "toilet", at: [wcMaxX - 1.15, 0, stallCenters[0]], yaw: -Math.PI / 2 },
    { id: 1, kind: "toilet", at: [wcMaxX - 1.15, 0, stallCenters[1]], yaw: -Math.PI / 2 },
    { id: 2, kind: "toilet", at: [wcMaxX - 1.15, 0, stallCenters[2]], yaw: -Math.PI / 2 },
    { id: 3, kind: "bench", at: [-wingCenterX, 0, -halfD + 1.25], yaw: 0 },
    { id: 4, kind: "bench", at: [-(exitGate.halfW + 3.4), 0, halfD - 1.35], yaw: Math.PI },
    { id: 5, kind: "bench", at: [-wingX - 1.35, FLOOR2_Y, upperArtZ], yaw: -Math.PI / 2 },
    { id: 6, kind: "bench", at: [wingCenterX, FLOOR2_Y, halfD - 1.35], yaw: Math.PI },
    { id: 7, kind: "chair", at: [diningCX - 1.75, 0, diningZ - 1.65], yaw: 0 },
    { id: 8, kind: "chair", at: [diningCX, 0, diningZ - 1.65], yaw: 0 },
    { id: 9, kind: "chair", at: [diningCX + 1.75, 0, diningZ - 1.65], yaw: 0 },
    { id: 10, kind: "chair", at: [diningCX - 1.75, 0, diningZ + 1.65], yaw: Math.PI },
    { id: 11, kind: "chair", at: [diningCX, 0, diningZ + 1.65], yaw: Math.PI },
    { id: 12, kind: "chair", at: [diningCX + 1.75, 0, diningZ + 1.65], yaw: Math.PI },
    { id: 13, kind: "chair", at: [cafeTables[0].x - 1.15, FLOOR2_Y, cafeTables[0].z], yaw: Math.PI / 2 },
    { id: 14, kind: "chair", at: [cafeTables[1].x - 1.15, FLOOR2_Y, cafeTables[1].z], yaw: Math.PI / 2 },
  ];
  const placements: readonly { at: readonly [number, number, number]; viewAt: readonly [number, number, number] }[] = [
    // #0 Mona Lật Đật — T1 Phòng Cổ Điển Tây Bắc
    { at: [-halfW + 0.45, 2.25, northArtZ], viewAt: [-halfW + 2.8, 0, northArtZ] },
    // #1 Đêm Đầy Sao — T2 Ban Công Thiên Văn Bắc
    { at: [0, FLOOR2_Y + 2.25, -halfD + 0.45], viewAt: [0, FLOOR2_Y, -halfD + 2.8] },
    // #2 Tiếng Thét Hoàng Hôn — T1 Thư Viện Đông Bắc
    { at: [halfW - 0.45, 2.25, northArtZ], viewAt: [halfW - 2.8, 0, northArtZ] },
    // #3 Sóng Lừng Phú Sĩ — T1 Phòng Phương Đông (Đông Nam)
    { at: [halfW - 0.45, 2.25, southArtZ], viewAt: [halfW - 2.8, 0, southArtZ] },
    // #4 Hoa Hướng Dương — T2 Phòng Tây
    { at: [-halfW + 0.45, FLOOR2_Y + 2.25, upperArtZ], viewAt: [-halfW + 2.8, FLOOR2_Y, upperArtZ] },
    // #5 Thiếu Nữ Khuyên Tai — T2 Phòng Đông
    { at: [halfW - 0.45, FLOOR2_Y + 2.25, upperArtZ], viewAt: [halfW - 2.8, FLOOR2_Y, upperArtZ] },
    // #6 Bình Sứ Hoàng Gia — T1 Đại Sảnh Trung Tâm
    { at: [-pedX, 2.0, pedZ], viewAt: [-pedX, 0, pedZ + 2.2] },
    // #7 Vương Miện Hoàng Kim — T1 Đại Sảnh Trung Tâm
    { at: [pedX, 2.0, pedZ], viewAt: [pedX, 0, pedZ + 2.2] },
    // #8 Tượng Mèo Vàng — T1 Sảnh Điêu Khắc Bắc
    { at: [0, 2.0, catPedZ], viewAt: [0, 0, catPedZ + 2.2] },
    // #9 Chén Thánh Hồng Ngọc — T2 Cầu Châu Báu Nam
    { at: [0, FLOOR2_Y + 2.0, southBridgeZ], viewAt: [-2.1, FLOOR2_Y, southBridgeZ] },
    // #10 Vườn Hoa Nhật Bản — T2 Phòng Đông Bắc
    { at: [halfW - 0.45, FLOOR2_Y + 2.25, upperNorthArtZ], viewAt: [halfW - 2.8, FLOOR2_Y, upperNorthArtZ] },
    // #11 Thuyền Buồm Vàng — T2 Phòng Tây Bắc
    { at: [-halfW + 0.45, FLOOR2_Y + 2.25, upperNorthArtZ], viewAt: [-halfW + 2.8, FLOOR2_Y, upperNorthArtZ] },
  ];
  const artworks: MuseumArtworkPlacement[] = ARTWORKS.map((art, i) => ({
    ...art,
    at: placements[i].at,
    viewAt: placements[i].viewAt,
  }));

  // Keep the inward swing clear. The lead officer starts within reach of the lock.
  const policeStarts: readonly Vec[] = [
    [barsX - 3.05, 0, corridorZ],
    ...[2.3, -2.65].flatMap(offset =>
      [3, 1.4, 4.6].map(distance => [barsX - distance, 0, corridorZ + offset] as Vec)),
    [barsX - 1.4, 0, corridorZ + 3.7],
    [barsX - 3, 0, corridorZ + 3.7],
  ];

  const thiefStarts: readonly Vec[] = [
    [-wingCenterX, 0, northArtZ + 0.8], // T1 Phòng Cổ Điển
    [wingCenterX, 0, northArtZ + 0.8], // T1 Thư Viện Đông
    [wingCenterX, 0, southArtZ - 0.6], // T1 Phòng Phương Đông
    [-wingCenterX, 0, southArtZ - 0.6], // T1 Phòng An Ninh
    [-wingCenterX, FLOOR2_Y, upperArtZ], // T2 Phòng Tây
    [wingCenterX, FLOOR2_Y, upperArtZ], // T2 Phòng Đông
    [-pedX, 0, pedZ - 3.0], // T1 Đại Sảnh Tây
    [pedX, 0, pedZ - 3.0], // T1 Đại Sảnh Đông
    [-3.4, FLOOR2_Y, southBridgeZ], // T2 Cầu Nam Tây
    [3.4, FLOOR2_Y, southBridgeZ], // T2 Cầu Nam Đông
  ];

  // 30 wide-open visitor NPC spawns across ALL 10 rooms & BOTH floors (supports up to 30 configurable NPCs cleanly!)
  const npcStarts: readonly Vec[] = [
    [-wingCenterX, 0, -halfD + 2.6], // T1 Phòng Cổ Điển Bắc
    [wingCenterX, 0, -halfD + 2.6], // T1 Thư Viện Bắc
    [-wingCenterX, 0, -4.4], // T1 Phòng Cổ Điển Giữa
    [wingCenterX, 0, -4.4], // T1 Thư Viện Giữa
    [-wingCenterX, 0, 2.2], // T1 Phòng An Ninh Bắc
    [wingCenterX, 0, 2.2], // T1 Phòng Phương Đông Bắc
    [wingCenterX, 0, halfD - 2.8], // T1 Phòng Phương Đông Nam
    [-wingCenterX + 1.5, 0, halfD - 2.6], // T1 Phòng An Ninh Nam
    [0, 0, -3.2], // T1 Đại Sảnh Bắc
    [0, 0, pedZ], // T1 Đại Sảnh Giữa
    [0, 0, pedZ + 4.2], // T1 Đại Sảnh Nam
    [-pedX - 2.8, 0, -1.8], // T1 Đại Sảnh Tây Bắc
    [pedX + 2.8, 0, -1.8], // T1 Đại Sảnh Đông Bắc
    [-pedX - 2.4, 0, pedZ + 3.4], // T1 Đại Sảnh Tây Nam
    [pedX + 2.4, 0, pedZ + 3.4], // T1 Đại Sảnh Đông Nam
    [diningCX - 4.0, 0, diningZ - 3.6], // T1 Phòng Ăn Hoàng Gia
    [-wingCenterX, FLOOR2_Y, -halfD + 2.8], // T2 Phòng Tây Bắc
    [wingCenterX, FLOOR2_Y, -halfD + 2.8], // T2 Phòng Đông Bắc
    [-wingCenterX, FLOOR2_Y, -6.2], // T2 Phòng Tây Bắc Giữa
    [wingCenterX, FLOOR2_Y, -6.2], // T2 Phòng Đông Bắc Giữa
    [-wingCenterX, FLOOR2_Y, 0.8], // T2 Phòng Tây Bắc-Giữa
    [wingCenterX, FLOOR2_Y, 0.8], // T2 Phòng Đông Bắc-Giữa
    [-wingCenterX, FLOOR2_Y, halfD - 2.8], // T2 Góc Tây Nam
    [wingCenterX, FLOOR2_Y, halfD - 2.8], // T2 Góc Đông Nam
    [-wingX * 0.65, FLOOR2_Y, southBridgeZ], // T2 Cầu Nam Tây
    [wingX * 0.65, FLOOR2_Y, southBridgeZ], // T2 Cầu Nam Đông
    [-wingX * 0.68, FLOOR2_Y, -halfD + 3.8], // T2 Ban Công Thiên Văn Tây
    [wingX * 0.68, FLOOR2_Y, -halfD + 3.8], // T2 Ban Công Thiên Văn Đông
    [-wingCenterX, FLOOR2_Y, upperArtZ + 3.6], // T2 Phòng Tây Nam Giữa
    [wingCenterX, FLOOR2_Y, upperArtZ + 3.6], // T2 Phòng Đông Nam Giữa
  ];

  const spec: MuseumSpec = {
    size,
    scale: s,
    visitorCount: meta.visitors,
    hallW,
    hallD,
    halfW,
    halfD,
    wingX,
    wingCenterX,
    wingW,
    doorNorthZ,
    doorSouthZ,
    upperArchNorthZ,
    upperArchSouthZ,
    southBridgeD,
    pedX,
    pedZ,
    catPedZ,
    stair,
    jail,
    exitGate,
    truck,
    wc,
    dining,
    kitchen,
    dance,
    cafeTables,
    seats,
    artworks,
    policeStarts,
    thiefStarts,
    npcStarts,
  };
  specCache.set(size, spec);
  return spec;
}

export const DEFAULT_SPEC = museumSpec("medium");

export function flatDist(a: Flat, b: Flat) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

export function sameFloor(ay: number, by: number) {
  return Math.abs(ay - by) < 2.25;
}

export function insideJail(p: Point3, spec: MuseumSpec = DEFAULT_SPEC) {
  const j = spec.jail;
  return p.y < j.maxY && p.x >= j.minX && p.x <= j.maxX && p.z >= j.minZ && p.z <= j.maxZ;
}

export function nearJailDoor(p: Point3, spec: MuseumSpec = DEFAULT_SPEC) {
  const j = spec.jail;
  return p.y < j.maxY && Math.hypot(p.x - j.barsX, p.z - j.corridorZ) < 3.25;
}

/** Returns the closest WC private stall door index (`0..2`) within 2.35m on Tầng 1, or `-1`. */
export function nearWcStallDoor(p: Point3, spec: MuseumSpec = DEFAULT_SPEC): number {
  if (p.y >= 3.4) return -1;
  let best = -1;
  let bestD = 2.35;
  for (const st of spec.wc.stalls) {
    const d = flatDist(p, st.doorAt);
    if (d < bestD) {
      bestD = d;
      best = st.id;
    }
  }
  return best;
}

/** True when standing on the Tầng 2 Disco Dance Floor! */
export function inDanceFloor(p: Point3, spec: MuseumSpec = DEFAULT_SPEC) {
  const d = spec.dance;
  return (
    sameFloor(p.y, d.y + 0.65) &&
    p.x >= d.floorMinX - 0.35 &&
    p.x <= d.floorMaxX + 0.35 &&
    p.z >= d.floorMinZ - 0.35 &&
    p.z <= d.floorMaxZ + 0.35
  );
}

/** Find the closest interactive toilet or velvet bench on the same floor within 2.0m. */
export function seatInReach(p: Point3, spec: MuseumSpec = DEFAULT_SPEC): MuseumSeat | null {
  let best: MuseumSeat | null = null;
  let bestD = 2.05;
  for (const seat of spec.seats) {
    if (!sameFloor(p.y, seat.at[1] + 0.65)) continue;
    const d = Math.hypot(p.x - seat.at[0], p.z - seat.at[2]);
    if (d < bestD) {
      bestD = d;
      best = seat;
    }
  }
  return best;
}

/** Inside the Separate Annex Guard Vestibule (outside the display hall, right next to the iron bars!). */
export function inSecurityVestibule(p: Point3, spec: MuseumSpec = DEFAULT_SPEC) {
  const j = spec.jail;
  return p.y < j.maxY && p.x >= j.vestibuleMinX && p.x <= j.vestibuleMaxX && p.z >= j.annexMinZ && p.z <= j.annexMaxZ;
}

export function inExitZone(p: Point3, spec: MuseumSpec = DEFAULT_SPEC) {
  const e = spec.exitGate;
  return p.y < e.maxY && Math.abs(p.x - e.x) <= e.halfW && p.z >= e.minZ;
}

/** True when standing right beside the Getaway Truck's open cargo loading ramp outside the South Exit Door! */
export function nearGetawayTruck(p: Point3, spec: MuseumSpec = DEFAULT_SPEC) {
  const t = spec.truck;
  return p.y < 3.2 && Math.hypot(p.x - t.loadAt[0], p.z - t.loadAt[2]) <= 3.85;
}

/** Check 360° proximity around an artwork or pedestal on the same floor (works from any side!). */
export function inArtworkReach(p: Point3, art: MuseumArtworkPlacement, reach?: number): boolean {
  if (Math.abs(p.y - (art.viewAt[1] + 0.65)) > 2.2) return false;
  const maxD = reach ?? (art.kind === "artifact" ? 3.55 : 3.65);
  return Math.hypot(p.x - art.at[0], p.z - art.at[2]) <= maxD;
}

/** Find the closest artwork on the same floor from ANY direction (360° around pedestals & paintings). */
export function artworkInReach(p: Point3, spec: MuseumSpec = DEFAULT_SPEC): number {
  let best = -1;
  let bestD = Infinity;
  for (const art of spec.artworks) {
    if (Math.abs(p.y - (art.viewAt[1] + 0.65)) > 2.2) continue;
    const maxD = art.kind === "artifact" ? 3.55 : 3.65;
    const d = Math.hypot(p.x - art.at[0], p.z - art.at[2]);
    if (d <= maxD && d < bestD) {
      bestD = d;
      best = art.id;
    }
  }
  return best;
}

function ramp(at: Vec, size: Vec, pitch: number): Piece {
  return { kind: "step", at, size, yaw: 0, pitch };
}

/** Partition wall helper along Z at fixed X with 2 wide arched doorways (`doorW = 3.8m`). */
function wingPartitionPieces(x: number, halfD: number, dNorth: number, dSouth: number, t: number): Piece[] {
  const dw = 3.8;
  const n0 = -halfD;
  const n1 = dNorth - dw / 2;
  const m0 = dNorth + dw / 2;
  const m1 = dSouth - dw / 2;
  const s0 = dSouth + dw / 2;
  const s1 = halfD;
  const out: Piece[] = [];
  const seg = (a: number, b: number) => {
    if (b - a > 0.15) out.push(piece("steel", [x, F1_H / 2, (a + b) / 2], [t, F1_H, b - a]));
  };
  seg(n0, n1);
  seg(m0, m1);
  seg(s0, s1);
  for (const z of [dNorth, dSouth]) {
    out.push(piece("steel", [x, (F1_H + ARCH_H) / 2, z], [t, F1_H - ARCH_H, dw]));
  }
  return out;
}

/** Archway cross-divider along X inside a wing (`xMin..xMax`) with a wide centered opening. */
function wingArchPieces(xMin: number, xMax: number, z: number, yBase: number, height: number, t: number): Piece[] {
  const w = xMax - xMin;
  const openW = Math.min(4.6, w * 0.48);
  const jambW = (w - openW) / 2;
  const openH = ARCH_H;
  return [
    piece("steel", [xMin + jambW / 2, yBase + height / 2, z], [jambW, height, t]),
    piece("steel", [xMax - jambW / 2, yBase + height / 2, z], [jambW, height, t]),
    piece("steel", [(xMin + xMax) / 2, yBase + openH + (height - openH) / 2, z], [openW, height - openH, t]),
  ];
}

/** Shared positions for the solid pillars and their decorative capitals. */
export function museumColumns({ stair, halfD, wingX, southBridgeD }: MuseumSpec) {
  const north = stair.xOffset - stair.width / 2 - 0.45;
  return [
    [-north, stair.zTop],
    [north, stair.zTop],
    [-wingX, halfD - southBridgeD],
    [wingX, halfD - southBridgeD],
  ] as const;
}

/** Build the complete Rapier collision Arena for any museum size (`small` / `medium` / `large`). */
export function museumArenaLayout(size: MuseumSize = "medium", players = 10): Arena {
  const spec = museumSpec(size);
  const { hallW, hallD, halfW, halfD, wingX, wingW, wingCenterX, southBridgeD, stair, jail, wc, dining, kitchen, exitGate, cafeTables, pedX, pedZ, catPedZ } = spec;
  const wallT = 0.8;
  const partT = 0.44;
  const stairCenterY = stair.rise / 2 - (stair.thick / 2) * Math.cos(stair.pitch);
  const stairCenterZ = (stair.zBottom + stair.zTop) / 2 - (stair.thick / 2) * Math.sin(stair.pitch);

  // West Outer Wall splits around the Security Corridor doorway
  const corrHalf = 1.55;
  const wNorthLen = jail.corridorZ - corrHalf - -halfD;
  const wSouthLen = halfD - (jail.corridorZ + corrHalf);

  // East Outer Wall splits around BOTH the open WC archway (`wc.z`) and Royal Dining Hall archway (`dining.z`)!
  const eSeg1Len = wc.z - wc.archHalfW - -halfD;
  const eSeg2Start = wc.z + wc.archHalfW;
  const eSeg2End = dining.z - dining.archHalfW;
  const eSeg2Len = eSeg2End - eSeg2Start;
  const eSeg3Start = dining.z + dining.archHalfW;
  const eSeg3Len = halfD - eSeg3Start;

  // Dining <-> Kitchen shared partition splits around wide pass-through archway
  const dkNorthLen = kitchen.z - kitchen.archHalfW - kitchen.minZ;
  const dkSouthLen = kitchen.maxZ - (kitchen.z + kitchen.archHalfW);

  // Prison Cell Bars split around a real 2.3m swinging iron gate opening (`jailDoorHalf = 1.15m`)!
  const jailDoorHalf = 1.15;
  const jBarNorthLen = jail.corridorZ - jailDoorHalf - jail.annexMinZ;
  const jBarSouthLen = jail.annexMaxZ - (jail.corridorZ + jailDoorHalf);

  // South Outer Wall splits cleanly around the 4.8m South Exit Doorway so players can run outside to the Getaway Truck!
  const sWingW = halfW - exitGate.halfW + wallT;
  const sWingCX = exitGate.halfW + sWingW / 2;

  const pieces: Piece[] = [
    // === GROUND FLOOR & OUTER SHELL + SOLID ROOF ===
    piece("plaza", [0, -0.5, 0], [hallW + 1.2, 1, hallD + 1.2]),
    ...storagePieces(spec),
    // South outer wall split cleanly around the 4.8m South Exit Doorway (sealed dynamically by `exitDoors` until exitOpen!)
    piece("steel", [-sWingCX, ROOF_Y / 2, halfD + wallT / 2], [sWingW, ROOF_Y, wallT]),
    piece("steel", [sWingCX, ROOF_Y / 2, halfD + wallT / 2], [sWingW, ROOF_Y, wallT]),
    piece("steel", [0, 3.7 + (ROOF_Y - 3.7) / 2, halfD + wallT / 2], [exitGate.halfW * 2 + 0.2, ROOF_Y - 3.7, wallT]),
    // === OUTDOOR SOUTH MUSEUM COURTYARD & ESCAPE STREET (ZERO FLOATING IN EMPTY SKY!) ===
    piece("plaza", [0, -0.5, halfD + 7.5], [32, 1, 15.6]),
    piece("steel", [-14.2, 1.4, halfD + 7.2], [0.6, 2.8, 14.8]),
    piece("steel", [14.2, 1.4, halfD + 7.2], [0.6, 2.8, 14.8]),
    piece("steel", [0, 1.4, halfD + 14.5], [29.0, 2.8, 0.6]),
    // East outer wall split around WC open archway & Dining Hall archway!
    piece("steel", [halfW + wallT / 2, ROOF_Y / 2, -halfD + eSeg1Len / 2], [wallT, ROOF_Y, eSeg1Len]),
    piece("steel", [halfW + wallT / 2, ROOF_Y / 2, eSeg2Start + eSeg2Len / 2], [wallT, ROOF_Y, eSeg2Len]),
    piece("steel", [halfW + wallT / 2, ROOF_Y / 2, eSeg3Start + eSeg3Len / 2], [wallT, ROOF_Y, eSeg3Len]),
    piece("steel", [halfW + wallT / 2, ARCH_H + (ROOF_Y - ARCH_H) / 2, wc.z], [wallT, ROOF_Y - ARCH_H, wc.archHalfW * 2]),
    piece("steel", [halfW + wallT / 2, ARCH_H + (ROOF_Y - ARCH_H) / 2, dining.z], [wallT, ROOF_Y - ARCH_H, dining.archHalfW * 2]),
    // West outer wall split cleanly around the Security Corridor Entrance!
    piece("steel", [-halfW - wallT / 2, ROOF_Y / 2, -halfD + wNorthLen / 2], [wallT, ROOF_Y, wNorthLen]),
    piece("steel", [-halfW - wallT / 2, ROOF_Y / 2, halfD - wSouthLen / 2], [wallT, ROOF_Y, wSouthLen]),
    piece("steel", [-halfW - wallT / 2, ARCH_H + (ROOF_Y - ARCH_H) / 2, jail.corridorZ], [wallT, ROOF_Y - ARCH_H, corrHalf * 2]),
    // Main gallery solid roof collider
    piece("steel", [0, ROOF_Y + 0.3, 0], [hallW + 1.6, 0.6, hallD + 1.6]),

    // === SPACIOUS WC RESTROOM ANNEX (OPEN ARCHWAY + 3 PRIVATE STALLS WITH INDIVIDUAL DOORS!) ===
    piece("plaza", [(wc.minX + wc.maxX) / 2, -0.5, wc.z], [wc.maxX - wc.minX + 0.8, 1, wc.maxZ - wc.minZ + 0.8]),
    piece("steel", [wc.maxX + 0.3, F1_H / 2, wc.z], [0.6, F1_H, wc.maxZ - wc.minZ + 0.8]),
    piece("steel", [(wc.minX + wc.maxX) / 2, F1_H / 2, wc.minZ - 0.3], [wc.maxX - wc.minX + 0.8, F1_H, 0.6]),
    piece("steel", [(wc.minX + wc.maxX) / 2, F1_H / 2, wc.maxZ + 0.3], [wc.maxX - wc.minX + 0.8, F1_H, 0.6]),
    piece("steel", [(wc.minX + wc.maxX) / 2, F1_H + 0.25, wc.z], [wc.maxX - wc.minX + 1.0, 0.5, wc.maxZ - wc.minZ + 1.0]),
    // WC North triple-sink vanity collider + Stall partition walls (leaving 1.68m door openings sealed by kinetic stall doors!)
    piece("cargo", [wc.minX + 3.6, 0.45, wc.minZ + 0.52], [5.6, 0.9, 0.84]),
    piece("steel", [(wc.stallFrontX + wc.maxX) / 2, 1.35, wc.z - 1.9], [wc.maxX - wc.stallFrontX, 2.7, 0.2]),
    piece("steel", [(wc.stallFrontX + wc.maxX) / 2, 1.35, wc.z + 1.9], [wc.maxX - wc.stallFrontX, 2.7, 0.2]),
    ...wc.stalls.flatMap((st) => {
      const nLen = st.z - st.doorHalfW - st.minZ;
      const sLen = st.maxZ - (st.z + st.doorHalfW);
      return [
        ...(nLen > 0.12 ? [piece("steel", [wc.stallFrontX, 1.35, st.minZ + nLen / 2], [0.22, 2.7, nLen])] : []),
        ...(sLen > 0.12 ? [piece("steel", [wc.stallFrontX, 1.35, st.maxZ - sLen / 2], [0.22, 2.7, sLen])] : []),
      ];
    }),

    // === GRAND ROYAL DINING HALL (PHÒNG ĂN) & SPACIOUS MUSEUM KITCHEN (NHÀ BẾP) ANNEXES ===
    piece("plaza", [(dining.minX + kitchen.maxX) / 2, -0.5, dining.z], [kitchen.maxX - dining.minX + 0.8, 1, dining.maxZ - dining.minZ + 0.8]),
    piece("steel", [kitchen.maxX + 0.3, F1_H / 2, dining.z], [0.6, F1_H, dining.maxZ - dining.minZ + 0.8]),
    piece("steel", [(dining.minX + kitchen.maxX) / 2, F1_H / 2, dining.minZ - 0.3], [kitchen.maxX - dining.minX + 0.8, F1_H, 0.6]),
    piece("steel", [(dining.minX + kitchen.maxX) / 2, F1_H / 2, dining.maxZ + 0.3], [kitchen.maxX - dining.minX + 0.8, F1_H, 0.6]),
    piece("steel", [(dining.minX + kitchen.maxX) / 2, F1_H + 0.25, dining.z], [kitchen.maxX - dining.minX + 1.0, 0.5, dining.maxZ - dining.minZ + 1.0]),
    // Dining <-> Kitchen divider wall with wide 4.0m open pass-through archway
    piece("steel", [kitchen.minX, F1_H / 2, kitchen.minZ + dkNorthLen / 2], [0.4, F1_H, dkNorthLen]),
    piece("steel", [kitchen.minX, F1_H / 2, kitchen.maxZ - dkSouthLen / 2], [0.4, F1_H, dkSouthLen]),
    piece("steel", [kitchen.minX, (ARCH_H + F1_H) / 2, kitchen.z], [0.4, F1_H - ARCH_H, kitchen.archHalfW * 2]),
    // Solid Grand Dining Banquet Table + Solid Kitchen Prep Counters, Double Stove & Double-Door Silver Fridge!
    piece("cargo", [dining.table.x, 0.45, dining.table.z], [dining.table.w, 0.9, dining.table.d]),
    piece("cargo", [(kitchen.minX + kitchen.maxX) / 2 - 0.6, 0.5, kitchen.minZ + 0.62], [6.8, 1.0, 1.04]),
    piece("cargo", [(kitchen.minX + kitchen.maxX) / 2 - 0.6, 0.5, kitchen.maxZ - 0.62], [6.8, 1.0, 1.04]),
    piece("cargo", [kitchen.maxX - 0.68, 1.2, kitchen.z - 2.6], [1.2, 2.4, 1.8]),
    piece("cargo", [kitchen.maxX - 0.58, 0.5, kitchen.z + 1.5], [1.04, 1.0, 4.4]),

    // === SOLID GALLERY FURNITURE COLLIDERS (ZERO WALKING THROUGH BOOKSHELVES/DESKS/TABLES!) ===
    // T1 East Library Mahogany Bookshelves (North wall)
    piece("cargo", [wingCenterX + 0.1, 1.55, -halfD + 0.38], [7.8, 3.1, 0.68]),
    // T1 East South Folding Screen, Potted Bonsai & Reception Desk
    piece("cargo", [wingCenterX, 1.15, halfD - 0.45], [4.3, 2.3, 0.34]),
    piece("cargo", [wingCenterX + 2.8, 0.72, halfD - 0.72], [0.95, 1.44, 0.95]),
    piece("cargo", [exitGate.halfW + 3.2, 0.54, halfD - 0.85], [3.74, 1.08, 1.04]),
    // Prison cell bunk & guard desk
    piece("cargo", [jail.annexMinX + 0.85, 0.32, jail.corridorZ], [1.15, 0.64, 3.7]),
    piece("cargo", [jail.annexMaxX - 1.3, 0.48, jail.annexMaxZ - 1.4], [1.4, 0.96, 2.2]),
    // T2 Ban Công Thiên Văn globes & T2 West Cafe round tables
    piece("cargo", [-4.2, FLOOR2_Y + 0.75, -halfD + 0.75], [0.9, 1.5, 0.9]),
    piece("cargo", [4.2, FLOOR2_Y + 0.75, -halfD + 0.75], [0.9, 1.5, 0.9]),
    ...cafeTables.map((t) => piece("cargo", [t.x, FLOOR2_Y + 0.44, t.z], [1.12, 0.88, 1.12])),

    // === DEDICATED SEPARATE PRISON ANNEX BUILDING (OUTSIDE THE WEST GALLERY WALL!) ===
    // Corridor + Annex floor slab (top = y 0)
    piece("plaza", [(jail.annexMinX + jail.corridorXStart) / 2, -0.5, jail.corridorZ], [jail.corridorXStart - jail.annexMinX + 1.2, 1, jail.annexMaxZ - jail.annexMinZ + 1.2]),
    // Security Corridor North & South walls + corridor ceiling
    piece("steel", [(jail.corridorXEnd + jail.corridorXStart) / 2, F1_H / 2, jail.corridorZ - 1.9], [4.2, F1_H, 0.44]),
    piece("steel", [(jail.corridorXEnd + jail.corridorXStart) / 2, F1_H / 2, jail.corridorZ + 1.9], [4.2, F1_H, 0.44]),
    piece("steel", [(jail.corridorXEnd + jail.corridorXStart) / 2, F1_H + 0.25, jail.corridorZ], [4.4, 0.5, 4.4]),
    // Separate Prison Building outer walls (West, North, South, East flanking corridor) + solid roof
    piece("steel", [jail.annexMinX - 0.3, F1_H / 2, jail.corridorZ], [0.6, F1_H, jail.annexMaxZ - jail.annexMinZ + 0.8]),
    piece("steel", [(jail.annexMinX + jail.annexMaxX) / 2, F1_H / 2, jail.annexMinZ - 0.3], [jail.annexMaxX - jail.annexMinX + 0.8, F1_H, 0.6]),
    piece("steel", [(jail.annexMinX + jail.annexMaxX) / 2, F1_H / 2, jail.annexMaxZ + 0.3], [jail.annexMaxX - jail.annexMinX + 0.8, F1_H, 0.6]),
    piece("steel", [jail.annexMaxX, F1_H / 2, (jail.annexMinZ + (jail.corridorZ - 1.7)) / 2], [0.44, F1_H, jail.corridorZ - 1.7 - jail.annexMinZ]),
    piece("steel", [jail.annexMaxX, F1_H / 2, (jail.annexMaxZ + (jail.corridorZ + 1.7)) / 2], [0.44, F1_H, jail.annexMaxZ - (jail.corridorZ + 1.7)]),
    piece("steel", [(jail.annexMinX + jail.annexMaxX) / 2, F1_H + 0.25, jail.corridorZ], [jail.annexMaxX - jail.annexMinX + 1.0, 0.5, jail.annexMaxZ - jail.annexMinZ + 1.0]),
    // Fixed Iron Cell Bars flanking the 2.3m swinging Iron Cell Gate (sealed dynamically by `jailDoorBody`!)
    piece("steel", [jail.barsX, F1_H / 2, jail.annexMinZ + jBarNorthLen / 2], [0.36, F1_H, jBarNorthLen]),
    piece("steel", [jail.barsX, F1_H / 2, jail.annexMaxZ - jBarSouthLen / 2], [0.36, F1_H, jBarSouthLen]),
    piece("steel", [jail.barsX, (ARCH_H + F1_H) / 2, jail.corridorZ], [0.36, F1_H - ARCH_H, jailDoorHalf * 2]),

    ...museumColumns(spec).map(([x, z]) => piece("stone", [x, ROOF_Y / 2, z], [0.86, ROOF_Y, 0.86])),

    // === TẦNG 1 & TẦNG 2: ARTIFACT PEDESTALS (4 pedestals!) ===
    piece("cargo", [-pedX, 0.72, pedZ], [2.1, 1.44, 2.1]),
    piece("cargo", [pedX, 0.72, pedZ], [2.1, 1.44, 2.1]),
    piece("cargo", [0, 0.72, catPedZ], [2.0, 1.44, 2.0]),
    piece("cargo", [0, FLOOR2_Y + 0.68, halfD - southBridgeD / 2], [1.8, 1.36, 1.8]),

    // === TẦNG 1: GRAND DUAL STAIRCASES WITH SOLID SIDE HANDRAILS & UNDER-STAIR MASONRY ===
    ramp([-stair.xOffset, stairCenterY, stairCenterZ], [stair.width, stair.thick, stair.length], stair.pitch),
    ramp([stair.xOffset, stairCenterY, stairCenterZ], [stair.width, stair.thick, stair.length], stair.pitch),
    ...([-1, 1] as const).flatMap((side) => {
      const sx = side * stair.xOffset;
      const railH = 1.08;
      const railY = stair.rise / 2 + (railH / 2) * Math.cos(stair.pitch);
      const railZ = (stair.zBottom + stair.zTop) / 2 + (railH / 2) * Math.sin(stair.pitch);
      const b1 = stair.zTop + 1.5;
      const b2 = stair.zTop + 4.5;
      const b3 = stair.zTop + 7.25;
      const b4 = stair.zTop + 9.2;
      return [
        ramp([sx - stair.width / 2 - 0.06, railY, railZ], [0.24, railH, stair.length], stair.pitch),
        ramp([sx + stair.width / 2 + 0.06, railY, railZ], [0.24, railH, stair.length], stair.pitch),
        piece("steel", [sx, 1.4, b1], [stair.width + 0.24, 2.8, 3.0]),
        piece("steel", [sx, 0.8, b2], [stair.width + 0.24, 1.6, 3.0]),
        piece("steel", [sx, 0.34, b3], [stair.width + 0.24, 0.68, 2.5]),
        piece("steel", [sx, 0.14, b4], [stair.width + 0.24, 0.28, 1.4]),
      ];
    }),

    // === TẦNG 1: SYMMETRICAL WEST & EAST GALLERY WING PARTITIONS + CROSS-ROOM ARCHES ===
    ...wingPartitionPieces(-wingX, halfD, spec.doorNorthZ, spec.doorSouthZ, partT),
    ...wingPartitionPieces(wingX, halfD, spec.doorNorthZ, spec.doorSouthZ, partT),
    ...wingArchPieces(-halfW, -wingX, -0.8, 0, F1_H, partT),
    ...wingArchPieces(wingX, halfW, -0.8, 0, F1_H, partT),

    // === TẦNG 2: FULL 360° MEZZANINE FLOOR SLABS ===
    piece("plaza", [0, FLOOR2_Y - 0.2, (-halfD + stair.zTop) / 2], [hallW + 0.4, 0.4, stair.zTop - -halfD]),
    piece("plaza", [-wingCenterX, FLOOR2_Y - 0.2, (stair.zTop + halfD) / 2], [wingW, 0.4, halfD - stair.zTop]),
    piece("plaza", [wingCenterX, FLOOR2_Y - 0.2, (stair.zTop + halfD) / 2], [wingW, 0.4, halfD - stair.zTop]),
    piece("plaza", [0, FLOOR2_Y - 0.2, halfD - southBridgeD / 2], [wingX * 2, 0.4, southBridgeD]),

    // === TẦNG 2: BALCONY BALUSTRADE RAILINGS ===
    piece("stone", [0, FLOOR2_Y + 0.52, stair.zTop - 0.14], [(stair.xOffset - stair.width / 2) * 2, 1.05, 0.28]),
    ...([-1, 1] as const).flatMap((side) => {
      const inner = stair.xOffset + stair.width / 2;
      const len = wingX - inner;
      return len > 0.35
        ? [piece("stone", [side * (inner + len / 2), FLOOR2_Y + 0.52, stair.zTop - 0.14], [len, 1.05, 0.28])]
        : [];
    }),
    piece("stone", [-wingX - 0.14, FLOOR2_Y + 0.52, (stair.zTop + (halfD - southBridgeD)) / 2], [0.28, 1.05, halfD - southBridgeD - stair.zTop]),
    piece("stone", [wingX + 0.14, FLOOR2_Y + 0.52, (stair.zTop + (halfD - southBridgeD)) / 2], [0.28, 1.05, halfD - southBridgeD - stair.zTop]),
    piece("stone", [0, FLOOR2_Y + 0.52, halfD - southBridgeD + 0.14], [wingX * 2, 1.05, 0.28]),

    // === TẦNG 2: UPPER ROYAL GALLERY ROOM ARCH WALLS ===
    ...wingArchPieces(-halfW, -wingX, spec.upperArchNorthZ, FLOOR2_Y, ROOF_Y - FLOOR2_Y, partT),
    ...wingArchPieces(-halfW, -wingX, spec.upperArchSouthZ, FLOOR2_Y, ROOF_Y - FLOOR2_Y, partT),
    ...wingArchPieces(wingX, halfW, spec.upperArchNorthZ, FLOOR2_Y, ROOF_Y - FLOOR2_Y, partT),
    ...wingArchPieces(wingX, halfW, spec.upperArchSouthZ, FLOOR2_Y, ROOF_Y - FLOOR2_Y, partT),
  ];

  return {
    id: "museum-heist",
    revision: 5,
    killY: -3,
    museum: spec,
    starts: spec.thiefStarts.slice(0, players),
    props: [],
    bushes: [],
    ascents: [],
    overlooks: [],
    drops: [],
    pieces,
  };
}

export const museum: Arena = museumArenaLayout("medium", 10);
export {
  closestVisitorNavNode,
  extendVisitorRoute,
  museumForwardPath,
  museumNavGraph,
  nearestMuseumNavPoint,
  nextMuseumWaypoint,
} from "./museum-nav";
