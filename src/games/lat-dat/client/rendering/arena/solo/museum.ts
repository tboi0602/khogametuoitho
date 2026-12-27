import * as T from "three";
import { ART_PALETTE, ART_SIZE, paletteIndex } from "../../../../logic/solo/museum/artworks";
import { DEFAULT_SPEC, F1_H, FLOOR2_Y, ROOF_Y, type MuseumSpec } from "../../../../logic/solo/maps/museum";
import type { MuseumView } from "../../../../logic/solo/museum/simulation";
import type { SoloView } from "../../../../logic/solo/snapshot";
import type { DollVisibility } from "../../characters/doll/visibility";
import type { DollMesh } from "../../characters/doll/doll-mesh";
import { solidShapes, type Shapes } from "../../solid-shapes";
import { createMuseumActors } from "./museum-actors";
import { createMuseumExit } from "./museum-exit";
import { createMuseumRooms } from "./museum-rooms";

const PAINT_TEX_SIZE = 128;
const UV_PRINT_TINT = new T.Color("#e879f9");

function drawPixelsOnCanvas(ctx: CanvasRenderingContext2D, pixels: string) {
  const cell = PAINT_TEX_SIZE / ART_SIZE;
  for (let y = 0; y < ART_SIZE; y++) {
    for (let x = 0; x < ART_SIZE; x++) {
      ctx.fillStyle = ART_PALETTE[paletteIndex(pixels[y * ART_SIZE + x])];
      ctx.fillRect(x * cell, y * cell, cell, cell);
    }
  }
}

type FrameDisplay = {
  id: number;
  mesh: T.Mesh;
  basePos: T.Vector3;
  facing: number;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: T.CanvasTexture;
  renderedPixels: string;
  uvBorder: T.Mesh;
  uvMat: T.MeshBasicMaterial;
};

/** Helper to draw a marble & gold balustrade railing into the lightweight non-raycast decor batch. */
function addBalustrade(d: Shapes, x: number, y: number, z: number, len: number, alongZ: boolean) {
  if (len <= 0.2) return;
  const gold = "#dca73b";
  const marble = "#f3ead9";
  if (alongZ) {
    d.box(marble, 0.24, 0.14, len, x, y + 0.07, z);
    d.box(gold, 0.28, 0.12, len + 0.06, x, y + 1.0, z);
    const posts = Math.max(2, Math.floor(len / 1.1));
    for (let i = 0; i <= posts; i++) {
      const pz = z - len / 2 + (i / posts) * len;
      d.box(marble, 0.12, 0.84, 0.12, x, y + 0.54, pz);
    }
  } else {
    d.box(marble, len, 0.14, 0.24, x, y + 0.07, z);
    d.box(gold, len + 0.06, 0.12, 0.28, x, y + 1.0, z);
    const posts = Math.max(2, Math.floor(len / 1.1));
    for (let i = 0; i <= posts; i++) {
      const px = x - len / 2 + (i / posts) * len;
      d.box(marble, 0.12, 0.84, 0.12, px, y + 0.54, z);
    }
  }
}

/** Helper to build a grand gilded chandelier suspended from the ceiling/roof (zero shadow cost!). */
function addChandelier(s: Shapes, x: number, topY: number, z: number, drop = 1.65) {
  const gold = "#e5b846";
  const glow = "#fff6cf";
  const cy = topY - drop;
  s.add(new T.CylinderGeometry(0.04, 0.04, drop, 6), gold, x, topY - drop / 2, z);
  s.add(new T.TorusGeometry(0.95, 0.06, 6, 14).rotateX(Math.PI / 2), gold, x, cy, z);
  s.add(new T.TorusGeometry(0.45, 0.05, 6, 12).rotateX(Math.PI / 2), gold, x, cy + 0.35, z);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const lx = x + Math.cos(a) * 0.95;
    const lz = z + Math.sin(a) * 0.95;
    s.add(new T.CylinderGeometry(0.05, 0.06, 0.24, 6), "#fff8e8", lx, cy + 0.14, lz);
    s.add(new T.SphereGeometry(0.11, 6, 6), glow, lx, cy + 0.3, lz);
  }
  s.add(new T.OctahedronGeometry(0.18), glow, x, cy - 0.18, z);
}

/** Visual partition wall with 2 wide arched doorways matching wingPartitionPieces 1:1. */
function addWingPartitionVisual(
  s: Shapes,
  d: Shapes,
  x: number,
  halfD: number,
  dNorth: number,
  dSouth: number,
  wallCol: string,
  gold: string,
) {
  const dw = 3.8;
  const seg = (a: number, b: number) => {
    if (b - a <= 0.15) return;
    s.box(wallCol, 0.44, F1_H, b - a, x, F1_H / 2, (a + b) / 2);
    d.box(gold, 0.52, 0.12, b - a + 0.06, x, 0.06, (a + b) / 2);
  };
  seg(-halfD, dNorth - dw / 2);
  seg(dNorth + dw / 2, dSouth - dw / 2);
  seg(dSouth + dw / 2, halfD);
  for (const dz of [dNorth, dSouth]) {
    s.box(wallCol, 0.44, 0.8, dw, x, 3.8, dz);
    d.box(gold, 0.52, 0.12, dw + 0.12, x, 3.4, dz);
  }
}

/** Visual cross-room archway divider matching wingArchPieces 1:1. */
function addWingArchVisual(
  s: Shapes,
  d: Shapes,
  xMin: number,
  xMax: number,
  z: number,
  yBase: number,
  height: number,
  wallCol: string,
  gold: string,
) {
  const w = xMax - xMin;
  const openW = Math.min(4.6, w * 0.48);
  const jambW = (w - openW) / 2;
  const openH = 3.4;
  s.box(wallCol, jambW, height, 0.44, xMin + jambW / 2, yBase + height / 2, z);
  s.box(wallCol, jambW, height, 0.44, xMax - jambW / 2, yBase + height / 2, z);
  s.box(wallCol, openW, height - openH, 0.44, (xMin + xMax) / 2, yBase + openH + (height - openH) / 2, z);
  d.box(gold, openW + 0.12, 0.12, 0.54, (xMin + xMax) / 2, yBase + openH, z);
}

/**
 * Parametric 2-Story Multi-Room Royal Museum + Dedicated Separate Annex Prison Building:
 * Optimized for silky 60 FPS:
 * - Clean split between structural `solid` (camera raycast) and lightweight `decor` (no raycast / no shadow pass)
 * - Warm HemisphereLight + only 2 PointLights (eliminates 15-PointLight WebGL shader freeze!)
 * - Toggleable 3D Royal Vase & Golden Crown meshes that disappear cleanly when stolen!
 */
export function museumArena(spec: MuseumSpec = DEFAULT_SPEC) {
  const { hallW, hallD, halfW, halfD, wingX, wingW, wingCenterX, southBridgeD, stair, jail, wc, dining, exitGate, pedX, pedZ, catPedZ, artworks } = spec;
  const s = solidShapes();
  const decor = solidShapes();
  const roofShapes = solidShapes();
  const group = new T.Group();

  const wallColor = "#f5ebda";
  const upperWall = "#f8f1e4";
  const wainscot = "#6f442c";
  const gold = "#dca73b";
  const slate = "#2c3b4d";
  const southBridgeZ = halfD - southBridgeD / 2;

  // =========================================================================
  // 1. TẦNG 1 MARBLE FLOOR & DISTINCT THEMED ROOM CARPETS (Zero overlap with Annex floor!)
  // =========================================================================
  s.box("#e6dac4", hallW, 0.8, hallD + 0.8, 0, -0.4, 0);
  const tile = 4;
  const nx = Math.ceil(halfW / tile);
  const nz = Math.ceil(halfD / tile);
  for (let gx = -nx; gx < nx; gx++) {
    for (let gz = -nz; gz < nz; gz++) {
      const minX = Math.max(-halfW + 0.04, gx * tile + 0.03);
      const maxX = Math.min(halfW - 0.04, (gx + 1) * tile - 0.03);
      const minZ = Math.max(-halfD + 0.04, gz * tile + 0.03);
      const maxZ = Math.min(halfD - 0.04, (gz + 1) * tile - 0.03);
      if (maxX - minX < 0.2 || maxZ - minZ < 0.2) continue;
      if ((gx + gz) % 2 !== 0) {
        decor.box("#d9cbb5", maxX - minX, 0.016, maxZ - minZ, (minX + maxX) / 2, 0.008, (minZ + maxZ) / 2);
      }
    }
  }

  const themedCarpet = (col: string, w: number, dLen: number, x: number, y: number, z: number) => {
    decor.box(col, w, 0.032, dLen, x, y + 0.016, z);
    decor.box("#e8b84c", w + 0.18, 0.022, dLen + 0.18, x, y + 0.011, z);
  };
  const carpet = (w: number, dLen: number, x: number, y: number, z: number) => themedCarpet("#9e2634", w, dLen, x, y, z);

  // Distinct Tầng 1 room floor accents & carpets!
  carpet(3.6, hallD - 10.0, 0, 0, 3.0); // Đại Sảnh Hoàng Gia (crimson)
  themedCarpet("#22497a", 4.6, 5.2, 0, 0, catPedZ + 0.8); // Sảnh Điêu Khắc Bắc (royal sapphire)
  themedCarpet("#8c4f2b", wingW - 3.0, halfD - 2.6, -wingCenterX, 0, (-halfD - 1.2) / 2); // Phòng Cổ Điển Tây Bắc (oak amber)
  themedCarpet("#2c4159", wingW - 3.6, halfD - 3.0, -wingCenterX, 0, (halfD - 0.2) / 2); // Phòng An Ninh Tây Nam (slate blue)
  themedCarpet("#1f6b52", wingW - 3.0, halfD - 2.6, wingCenterX, 0, (-halfD - 1.2) / 2); // Thư Viện Đông Bắc (emerald)
  themedCarpet("#c79b5b", wingW - 3.0, halfD - 3.0, wingCenterX, 0, (halfD - 0.2) / 2); // Phòng Phương Đông (bamboo gold)

  // Themed wall-flush SOLID furniture (camera-blocking `s` bodies + Rapier colliders -> ZERO walking/seeing through!)
  // T1 Thư Viện Đông Bắc: antique mahogany bookshelves lining North wall
  for (const bx of [wingCenterX - 2.6, wingCenterX + 0.2, wingCenterX + 2.8]) {
    s.box("#4a2918", 2.1, 3.1, 0.56, bx, 1.55, -halfD + 0.36);
    for (let shelf = 0; shelf < 4; shelf++) {
      decor.box(shelf % 2 ? "#9e2634" : "#2563eb", 1.78, 0.34, 0.36, bx, 0.65 + shelf * 0.68, -halfD + 0.44);
    }
  }
  // T1 Phòng Phương Đông (Đông Nam): crimson lacquer folding screen + potted bonsai against South wall
  s.box("#8a1c26", 4.2, 2.3, 0.22, wingCenterX, 1.15, halfD - 0.42);
  decor.box(gold, 4.35, 0.12, 0.28, wingCenterX, 2.32, halfD - 0.42);
  s.box("#3d271c", 0.8, 0.65, 0.8, wingCenterX + 2.8, 0.33, halfD - 0.72);
  decor.add(new T.SphereGeometry(0.55, 8, 6), "#2e7d47", wingCenterX + 2.8, 1.12, halfD - 0.72);
  // T1 Đại Sảnh South-East: Reception desk tucked cleanly beside South Exit wall
  s.box("#5c341d", 3.6, 1.02, 0.92, exitGate.halfW + 3.2, 0.51, halfD - 0.85);
  s.box("#f3e8d4", 3.74, 0.1, 1.04, exitGate.halfW + 3.2, 1.05, halfD - 0.85);

  // =========================================================================
  // 2. OUTER 2-STORY PALACE WALLS (Structural walls in `solid`, trims in `decor`)
  // =========================================================================
  s.box(wallColor, hallW + 1.6, ROOF_Y, 0.8, 0, ROOF_Y / 2, -halfD - 0.4);
  decor.box(wainscot, hallW, 1.15, 0.14, 0, 0.58, -halfD + 0.02);
  decor.box(gold, hallW, 0.12, 0.18, 0, 1.18, -halfD + 0.03);
  decor.box(wainscot, hallW, 1.0, 0.14, 0, FLOOR2_Y + 0.5, -halfD + 0.02);
  decor.box(gold, hallW, 0.14, 0.2, 0, FLOOR2_Y + 1.04, -halfD + 0.03);
  decor.box(gold, hallW, 0.24, 0.28, 0, ROOF_Y - 0.14, -halfD + 0.06);

  // South outer wall flanking Exit Gate
  for (const side of [-1, 1]) {
    const segW = halfW - exitGate.halfW;
    const cx = side * (exitGate.halfW + segW / 2);
    s.box(wallColor, segW + 0.8, ROOF_Y, 0.8, cx, ROOF_Y / 2, halfD + 0.4);
    decor.box(wainscot, segW, 1.15, 0.14, cx, 0.58, halfD - 0.02);
    decor.box(gold, segW, 0.12, 0.18, cx, 1.18, halfD - 0.03);
  }
  s.box(wallColor, exitGate.halfW * 2 + 0.4, ROOF_Y - 3.7, 0.8, 0, 3.7 + (ROOF_Y - 3.7) / 2, halfD + 0.4);
  decor.box(gold, hallW, 0.24, 0.28, 0, ROOF_Y - 0.14, halfD - 0.06);

  // East outer wall split cleanly around the Spacious WC open archway & Royal Dining Hall archway!
  const eSeg1Len = wc.z - wc.archHalfW - -halfD;
  const eSeg2Start = wc.z + wc.archHalfW;
  const eSeg2End = dining.z - dining.archHalfW;
  const eSeg2Len = eSeg2End - eSeg2Start;
  const eSeg3Start = dining.z + dining.archHalfW;
  const eSeg3Len = halfD - eSeg3Start;
  s.box(wallColor, 0.8, ROOF_Y, eSeg1Len, halfW + 0.4, ROOF_Y / 2, -halfD + eSeg1Len / 2);
  s.box(wallColor, 0.8, ROOF_Y, eSeg2Len, halfW + 0.4, ROOF_Y / 2, eSeg2Start + eSeg2Len / 2);
  s.box(wallColor, 0.8, ROOF_Y, eSeg3Len, halfW + 0.4, ROOF_Y / 2, eSeg3Start + eSeg3Len / 2);
  s.box(wallColor, 0.8, ROOF_Y - 3.4, wc.archHalfW * 2 + 0.1, halfW + 0.4, 3.4 + (ROOF_Y - 3.4) / 2, wc.z);
  s.box(wallColor, 0.8, ROOF_Y - 3.6, dining.archHalfW * 2 + 0.1, halfW + 0.4, 3.6 + (ROOF_Y - 3.6) / 2, dining.z);
  decor.box(wainscot, 0.14, 1.15, eSeg1Len, halfW - 0.02, 0.58, -halfD + eSeg1Len / 2);
  decor.box(wainscot, 0.14, 1.15, eSeg2Len, halfW - 0.02, 0.58, eSeg2Start + eSeg2Len / 2);
  decor.box(wainscot, 0.14, 1.15, eSeg3Len, halfW - 0.02, 0.58, eSeg3Start + eSeg3Len / 2);
  decor.box(wainscot, 0.14, 1.0, hallD, halfW - 0.02, FLOOR2_Y + 0.5, 0);
  decor.box(gold, 0.18, 0.12, hallD, halfW - 0.02, FLOOR2_Y + 1.04, 0);
  decor.box(gold, 0.28, 0.24, hallD, halfW - 0.06, ROOF_Y - 0.14, 0);

  // West outer wall split cleanly around the Security Corridor Entrance leading OUTSIDE to the Prison Annex!
  const corrHalf = 1.55;
  const wNorthLen = jail.corridorZ - corrHalf - -halfD;
  const wSouthLen = halfD - (jail.corridorZ + corrHalf);
  s.box(wallColor, 0.8, ROOF_Y, wNorthLen, -halfW - 0.4, ROOF_Y / 2, -halfD + wNorthLen / 2);
  s.box(wallColor, 0.8, ROOF_Y, wSouthLen, -halfW - 0.4, ROOF_Y / 2, halfD - wSouthLen / 2);
  s.box(wallColor, 0.8, ROOF_Y - 3.4, corrHalf * 2 + 0.2, -halfW - 0.4, 3.4 + (ROOF_Y - 3.4) / 2, jail.corridorZ);
  decor.box(wainscot, 0.14, 1.15, wNorthLen, -halfW + 0.02, 0.58, -halfD + wNorthLen / 2);
  decor.box(wainscot, 0.14, 1.15, wSouthLen, -halfW + 0.02, 0.58, halfD - wSouthLen / 2);
  decor.box(wainscot, 0.14, 1.0, hallD, -halfW + 0.02, FLOOR2_Y + 0.5, 0);
  decor.box(gold, 0.18, 0.12, hallD, -halfW + 0.02, FLOOR2_Y + 1.04, 0);
  decor.box(gold, 0.28, 0.24, hallD, -halfW + 0.06, ROOF_Y - 0.14, 0);
  decor.box(slate, 0.34, 3.55, 0.32, -halfW + 0.06, 1.78, jail.corridorZ - corrHalf - 0.12);
  decor.box(slate, 0.34, 3.55, 0.32, -halfW + 0.06, 1.78, jail.corridorZ + corrHalf + 0.12);
  decor.box("#dc2626", 0.38, 0.34, corrHalf * 2 + 0.6, -halfW + 0.06, 3.45, jail.corridorZ);

  // =========================================================================
  // 3. DEDICATED SEPARATE PRISON ANNEX BUILDING (OUTSIDE THE GALLERY HALL — ZERO Z-FIGHTING!)
  // =========================================================================
  const annexW = jail.annexMaxX - jail.annexMinX;
  const annexD = jail.annexMaxZ - jail.annexMinZ;
  const annexCX = (jail.annexMinX + jail.annexMaxX) / 2;
  const corrCX = (jail.corridorXEnd + jail.corridorXStart) / 2;
  // Slate floor ends cleanly at `x = -halfW` (never overlaps the main gallery marble floor at y = 0!)
  const annexFloorW = jail.corridorXStart - (jail.annexMinX - 0.4);
  const annexFloorCX = (jail.annexMinX - 0.4 + jail.corridorXStart) / 2;
  s.box("#43505c", annexFloorW, 0.8, annexD + 0.8, annexFloorCX, -0.4, jail.corridorZ);
  s.box(slate, 3.94, F1_H, 0.44, corrCX, F1_H / 2, jail.corridorZ - 1.9);
  s.box(slate, 3.94, F1_H, 0.44, corrCX, F1_H / 2, jail.corridorZ + 1.9);
  decor.box("#dc2626", 3.88, 0.14, 0.12, corrCX, 1.35, jail.corridorZ - 1.66);
  decor.box("#dc2626", 3.88, 0.14, 0.12, corrCX, 1.35, jail.corridorZ + 1.66);
  s.box("#243140", 4.4, 0.46, 4.4, corrCX, F1_H + 0.23, jail.corridorZ);
  s.box(slate, 0.6, 4.4, annexD + 0.8, jail.annexMinX - 0.3, 2.2, jail.corridorZ);
  s.box(slate, annexW + 0.8, 4.4, 0.6, annexCX, 2.2, jail.annexMinZ - 0.3);
  s.box(slate, annexW + 0.8, 4.4, 0.6, annexCX, 2.2, jail.annexMaxZ + 0.3);
  s.box(slate, 0.44, 4.4, jail.corridorZ - 1.7 - jail.annexMinZ, jail.annexMaxX, 2.2, (jail.annexMinZ + jail.corridorZ - 1.7) / 2);
  s.box(slate, 0.44, 4.4, jail.annexMaxZ - (jail.corridorZ + 1.7), jail.annexMaxX, 2.2, (jail.annexMaxZ + jail.corridorZ + 1.7) / 2);
  s.box("#243140", annexW + 1.2, 0.52, annexD + 1.2, annexCX, 4.66, jail.corridorZ);
  // Fixed iron bars flanking the 2.3m swinging Steel Cell Gate (the gate itself swings in museum-rooms.ts!)
  decor.box("#1e293b", 0.42, 0.34, annexD, jail.barsX, 4.2, jail.corridorZ);
  decor.box("#1e293b", 0.42, 0.9, 2.3, jail.barsX, 3.75, jail.corridorZ);
  const barCount = Math.floor(annexD / 0.56);
  for (let i = 0; i < barCount; i++) {
    const bz = jail.annexMinZ + 0.35 + i * 0.56;
    if (Math.abs(bz - jail.corridorZ) < 1.12) continue; // leave opening for hinged cell gate!
    decor.add(new T.CylinderGeometry(0.055, 0.055, 4.05, 6), "#334155", jail.barsX, 2.12, bz);
  }
  s.box("#475569", 1.1, 0.55, 3.6, jail.annexMinX + 0.85, 0.28, jail.corridorZ);
  decor.box("#94a3b8", 1.15, 0.08, 3.7, jail.annexMinX + 0.85, 0.58, jail.corridorZ);
  s.box("#3b281c", 1.4, 0.95, 2.2, jail.annexMaxX - 1.3, 0.48, jail.annexMaxZ - 1.4);
  decor.box("#0ea5e9", 0.14, 0.48, 0.78, jail.annexMaxX - 1.3, 1.2, jail.annexMaxZ - 1.4);

  // =========================================================================
  // 4. TẦNG 1 SYMMETRICAL GALLERY WING PARTITIONS & CROSS-ROOM ARCHES
  // =========================================================================
  addWingPartitionVisual(s, decor, -wingX, halfD, spec.doorNorthZ, spec.doorSouthZ, wallColor, gold);
  addWingPartitionVisual(s, decor, wingX, halfD, spec.doorNorthZ, spec.doorSouthZ, wallColor, gold);
  addWingArchVisual(s, decor, -halfW, -wingX, -0.8, 0, F1_H, wallColor, gold);
  addWingArchVisual(s, decor, wingX, halfW, -0.8, 0, F1_H, wallColor, gold);

  // =========================================================================
  // 5. GRAND DUAL STAIRCASES UP TO TẦNG 2 (structural body in `s`, carpets & handrails in `decor`)
  // =========================================================================
  const steps = 18;
  const stepRun = stair.run / steps;
  const stepRise = stair.rise / steps;
  for (const side of [-1, 1] as const) {
    const sx = side * stair.xOffset;
    for (let i = 0; i < steps; i++) {
      const sy = Math.max(0.08, (i + 0.5) * stepRise);
      const sz = stair.zBottom - (i + 0.5) * stepRun;
      s.box("#ebe0cd", stair.width, sy, stepRun + 0.04, sx, sy / 2, sz);
      decor.box("#9e2634", stair.width - 0.72, 0.036, stepRun + 0.05, sx, sy + 0.018, sz);
      decor.box(gold, stair.width - 0.58, 0.026, stepRun + 0.05, sx, sy + 0.013, sz);
    }
    for (const edge of [-1, 1] as const) {
      const rx = sx + edge * (stair.width / 2 + 0.04);
      for (let i = 0; i <= 7; i++) {
        const f = i / 7;
        const py = f * stair.rise;
        const pz = stair.zBottom - f * stair.run;
        decor.box("#f3ead9", 0.16, 0.94, 0.16, rx, py + 0.47, pz);
        decor.add(new T.SphereGeometry(0.11, 6, 6), gold, rx, py + 0.98, pz);
      }
      const rail = new T.BoxGeometry(0.18, 0.14, stair.length);
      rail.rotateX(stair.pitch);
      decor.add(rail, gold, rx, stair.rise / 2 + 0.96, (stair.zBottom + stair.zTop) / 2);
    }
  }

  // =========================================================================
  // 6. TẦNG 2 FULL 360° MEZZANINE FLOOR, BALUSTRADES & 5 DISTINCT UPPER ROOMS
  // =========================================================================
  const northDepth = stair.zTop - -halfD;
  const wingLen = halfD - stair.zTop;
  const atriumLen = halfD - southBridgeD - stair.zTop;
  s.box("#e9decb", hallW + 0.4, 0.4, northDepth, 0, FLOOR2_Y - 0.2, (-halfD + stair.zTop) / 2);
  decor.box(gold, hallW, 0.16, 0.24, 0, FLOOR2_Y - 0.34, stair.zTop - 0.02);
  s.box("#e9decb", wingW, 0.4, wingLen, -wingCenterX, FLOOR2_Y - 0.2, (stair.zTop + halfD) / 2);
  s.box("#e9decb", wingW, 0.4, wingLen, wingCenterX, FLOOR2_Y - 0.2, (stair.zTop + halfD) / 2);
  decor.box(gold, 0.24, 0.16, atriumLen, -wingX - 0.02, FLOOR2_Y - 0.34, (stair.zTop + halfD - southBridgeD) / 2);
  decor.box(gold, 0.24, 0.16, atriumLen, wingX + 0.02, FLOOR2_Y - 0.34, (stair.zTop + halfD - southBridgeD) / 2);
  s.box("#e9decb", wingX * 2, 0.4, southBridgeD, 0, FLOOR2_Y - 0.2, southBridgeZ);
  decor.box(gold, wingX * 2, 0.16, 0.24, 0, FLOOR2_Y - 0.34, halfD - southBridgeD + 0.02);

  // Distinct Tầng 2 themed carpets & astronomy/lounge decor!
  themedCarpet("#1c3259", hallW - 8.0, 3.0, 0, FLOOR2_Y, (-halfD + stair.zTop) / 2); // Ban Công Thiên Văn Bắc (midnight blue)
  themedCarpet("#1e5b63", wingW - 3.4, Math.max(4, spec.upperArchNorthZ - stair.zTop), -wingCenterX, FLOOR2_Y, (stair.zTop + spec.upperArchNorthZ) / 2); // Phòng Tây Bắc (ocean teal)
  themedCarpet("#8c3f59", wingW - 3.4, Math.max(4, spec.upperArchNorthZ - stair.zTop), wingCenterX, FLOOR2_Y, (stair.zTop + spec.upperArchNorthZ) / 2); // Phòng Đông Bắc (sakura rose)
  themedCarpet("#b07827", wingW - 3.4, Math.max(4, spec.upperArchSouthZ - spec.upperArchNorthZ - 1.2), -wingCenterX, FLOOR2_Y, (spec.upperArchNorthZ + spec.upperArchSouthZ) / 2); // Phòng Tây (sunlit gold)
  themedCarpet("#5a3478", wingW - 3.4, Math.max(4, spec.upperArchSouthZ - spec.upperArchNorthZ - 1.2), wingCenterX, FLOOR2_Y, (spec.upperArchNorthZ + spec.upperArchSouthZ) / 2); // Phòng Đông (royal purple)
  carpet(wingX * 2 - 1.2, 3.0, 0, FLOOR2_Y, southBridgeZ); // Cầu Châu Báu Nam (crimson)

  // T2 Ban Công Thiên Văn: ornate golden armillary globe & telescope flanking Đêm Đầy Sao
  for (const gx of [-4.2, 4.2]) {
    s.box("#5a321b", 0.75, 0.9, 0.75, gx, FLOOR2_Y + 0.45, -halfD + 0.75);
    decor.add(new T.SphereGeometry(0.36, 10, 8), "#2c6ea8", gx, FLOOR2_Y + 1.25, -halfD + 0.75);
    decor.add(new T.TorusGeometry(0.46, 0.04, 6, 14), gold, gx, FLOOR2_Y + 1.25, -halfD + 0.75);
  }

  addBalustrade(decor, 0, FLOOR2_Y, stair.zTop - 0.14, (stair.xOffset - stair.width / 2) * 2, false);
  for (const side of [-1, 1] as const) {
    const inner = stair.xOffset + stair.width / 2;
    const len = wingX - inner;
    if (len > 0.35) {
      addBalustrade(decor, side * (inner + len / 2), FLOOR2_Y, stair.zTop - 0.14, len, false);
    }
  }
  addBalustrade(decor, -wingX - 0.14, FLOOR2_Y, (stair.zTop + halfD - southBridgeD) / 2, atriumLen, true);
  addBalustrade(decor, wingX + 0.14, FLOOR2_Y, (stair.zTop + halfD - southBridgeD) / 2, atriumLen, true);
  addBalustrade(decor, 0, FLOOR2_Y, halfD - southBridgeD + 0.14, wingX * 2, false);

  const upperH = ROOF_Y - FLOOR2_Y;
  addWingArchVisual(s, decor, -halfW, -wingX, spec.upperArchNorthZ, FLOOR2_Y, upperH, upperWall, gold);
  addWingArchVisual(s, decor, -halfW, -wingX, spec.upperArchSouthZ, FLOOR2_Y, upperH, upperWall, gold);
  addWingArchVisual(s, decor, wingX, halfW, spec.upperArchNorthZ, FLOOR2_Y, upperH, upperWall, gold);
  addWingArchVisual(s, decor, wingX, halfW, spec.upperArchSouthZ, FLOOR2_Y, upperH, upperWall, gold);

  // Place North columns cleanly on the inner balcony corners (zero overlap with flush staircases!)
  const northColX = stair.xOffset - stair.width / 2 - 0.45;
  for (const [cx, cz] of [
    [-northColX, stair.zTop],
    [northColX, stair.zTop],
    [-wingX, halfD - southBridgeD],
    [wingX, halfD - southBridgeD],
  ] as const) {
    decor.box("#e6dac4", 1.15, 0.4, 1.15, cx, 0.2, cz);
    s.add(new T.CylinderGeometry(0.42, 0.46, ROOF_Y - 0.6, 10), "#f6efe1", cx, ROOF_Y / 2, cz);
    decor.box(gold, 1.18, 0.28, 1.18, cx, FLOOR2_Y - 0.1, cz);
    decor.box(gold, 1.24, 0.34, 1.24, cx, ROOF_Y - 0.18, cz);
  }

  // =========================================================================
  // 7. FOUR VELVET ARTIFACT PEDESTALS + 4 DISAPPEARING 3D ARTIFACTS + GLASS SECURITY DOMES!
  // =========================================================================
  const artifactMeshes = new Map<number, T.Mesh>();
  const glassDomeMeshes = new Map<number, T.Group>();
  const glassMat = new T.MeshStandardMaterial({
    color: "#bae6fd",
    transparent: true,
    opacity: 0.28,
    roughness: 0.1,
    metalness: 0.2,
    depthWrite: false,
  });
  const laserRingMat = new T.MeshBasicMaterial({ color: "#ef4444", transparent: true, opacity: 0.72, side: T.DoubleSide });
  const domeGeo = new T.CylinderGeometry(0.84, 0.84, 1.56, 16, 1, false);
  const laserRingGeo = new T.RingGeometry(0.82, 0.9, 20).rotateX(-Math.PI / 2);
  const pedestalSpecs = [
    { id: 6, x: -pedX, y: 0, z: pedZ, size: 2.08, kind: "vase" as const },
    { id: 7, x: pedX, y: 0, z: pedZ, size: 2.08, kind: "crown" as const },
    { id: 8, x: 0, y: 0, z: catPedZ, size: 1.96, kind: "cat" as const },
    { id: 9, x: 0, y: FLOOR2_Y, z: southBridgeZ, size: 1.76, kind: "chalice" as const },
  ];
  for (const { id, x: px, y: py, z: pz, size: pSize, kind } of pedestalSpecs) {
    s.box("#f3e9d6", pSize, 1.32, pSize, px, py + 0.66, pz);
    decor.box("#9e2634", pSize + 0.1, 0.14, pSize + 0.1, px, py + 1.38, pz);
    decor.box(gold, pSize + 0.16, 0.08, pSize + 0.16, px, py + 0.06, pz);

    const artShape = solidShapes();
    if (kind === "vase") {
      artShape.add(new T.CylinderGeometry(0.28, 0.42, 0.55, 14), "#285ea8", px, py + 1.72, pz);
      artShape.add(new T.SphereGeometry(0.45, 14, 10), "#f5f1e6", px, py + 2.04, pz);
      artShape.add(new T.CylinderGeometry(0.24, 0.19, 0.45, 14), "#285ea8", px, py + 2.52, pz);
      artShape.add(new T.TorusGeometry(0.26, 0.055, 8, 14).rotateX(Math.PI / 2), gold, px, py + 2.74, pz);
    } else if (kind === "crown") {
      artShape.box("#8a1f2c", 0.95, 0.18, 0.95, px, py + 1.54, pz);
      artShape.add(new T.CylinderGeometry(0.46, 0.4, 0.36, 12), "#f7c942", px, py + 1.82, pz);
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        artShape.add(new T.ConeGeometry(0.11, 0.34, 6), "#ffd95e", px + Math.sin(a) * 0.4, py + 2.12, pz + Math.cos(a) * 0.4);
        artShape.add(new T.OctahedronGeometry(0.08), k % 2 ? "#e23d3d" : "#44c2e0", px + Math.sin(a) * 0.43, py + 1.85, pz + Math.cos(a) * 0.43);
      }
    } else if (kind === "cat") {
      // Tượng Mèo Vàng Ai Cập (seated golden Egyptian statue with crimson collar & pointed ears!)
      artShape.box("#22497a", 0.88, 0.18, 0.88, px, py + 1.54, pz);
      artShape.add(new T.CylinderGeometry(0.22, 0.34, 0.72, 10), "#f2be35", px, py + 1.98, pz);
      artShape.add(new T.TorusGeometry(0.24, 0.055, 6, 12).rotateX(Math.PI / 2), "#d93636", px, py + 2.34, pz);
      artShape.add(new T.SphereGeometry(0.26, 10, 8), "#ffd447", px, py + 2.56, pz);
      artShape.add(new T.ConeGeometry(0.1, 0.24, 4), "#ffd447", px - 0.16, py + 2.86, pz);
      artShape.add(new T.ConeGeometry(0.1, 0.24, 4), "#ffd447", px + 0.16, py + 2.86, pz);
      artShape.add(new T.SphereGeometry(0.045, 6, 6), "#10b981", px - 0.1, py + 2.6, pz + 0.22);
      artShape.add(new T.SphereGeometry(0.045, 6, 6), "#10b981", px + 0.1, py + 2.6, pz + 0.22);
    } else {
      // Chén Thánh Hồng Ngọc (royal golden goblet encrusted with ruby gems!)
      artShape.box("#5a1d32", 0.84, 0.16, 0.84, px, py + 1.52, pz);
      artShape.add(new T.CylinderGeometry(0.32, 0.36, 0.12, 12), gold, px, py + 1.66, pz);
      artShape.add(new T.CylinderGeometry(0.1, 0.14, 0.48, 10), "#f7c942", px, py + 1.96, pz);
      artShape.add(new T.CylinderGeometry(0.4, 0.2, 0.46, 12), "#ffd95e", px, py + 2.4, pz);
      artShape.add(new T.TorusGeometry(0.4, 0.045, 6, 14).rotateX(Math.PI / 2), gold, px, py + 2.63, pz);
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2;
        artShape.add(new T.OctahedronGeometry(0.09), "#e11d48", px + Math.sin(a) * 0.34, py + 2.42, pz + Math.cos(a) * 0.34);
      }
    }
    const artMesh = artShape.mesh();
    artMesh.castShadow = true;
    artMesh.receiveShadow = true;
    artifactMeshes.set(id, artMesh);

    // Translucent Security Glass Dome & glowing red laser base ring protecting each 3D artifact!
    const domeGroup = new T.Group();
    const glassMesh = new T.Mesh(domeGeo, glassMat);
    glassMesh.position.set(px, py + 2.22, pz);
    const ringMesh = new T.Mesh(laserRingGeo, laserRingMat);
    ringMesh.position.set(px, py + 1.46, pz);
    domeGroup.add(glassMesh, ringMesh);
    glassDomeMeshes.set(id, domeGroup);
    group.add(artMesh, domeGroup);
  }

  // =========================================================================
  // 8. GRAND EXIT GATE FRAME & PAINTING WALL FRAMES (Paintings ONLY — no 2D board on pedestals!)
  // =========================================================================
  for (const side of [-1, 1]) {
    decor.box(gold, 0.34, 3.7, 0.48, side * (exitGate.halfW + 0.14), 1.85, halfD - 0.02);
  }
  decor.box(gold, exitGate.halfW * 2 + 0.6, 0.36, 0.52, 0, 3.7, halfD - 0.02);

  for (const art of artworks) {
    if (art.kind !== "painting") continue;
    const [ax, ay, az] = art.at;
    const fx = ax - Math.sin(art.facing) * 0.08;
    const fz = az - Math.cos(art.facing) * 0.08;
    decor.box("#c58f2b", 2.48, 2.48, 0.18, fx, ay, fz, art.facing);
    decor.box("#8a5d17", 2.28, 2.28, 0.21, fx, ay, fz, art.facing);
    const floorY = art.viewAt[1];
    for (const side of [-1, 1]) {
      const px = ax + Math.cos(art.facing) * side * 1.35 + Math.sin(art.facing) * 0.9;
      const pz = az - Math.sin(art.facing) * side * 1.35 + Math.cos(art.facing) * 0.9;
      decor.add(new T.CylinderGeometry(0.055, 0.075, 0.92, 6), gold, px, floorY + 0.46, pz);
      decor.add(new T.SphereGeometry(0.085, 6, 6), gold, px, floorY + 0.95, pz);
    }
  }

  // =========================================================================
  // 9. MÁI NHÀ (GRAND ROOF, COFFERED CEILING, GLASS SKYLIGHT DOME & CHANDELIERS!)
  // =========================================================================
  const ceilingCol = "#f3e8d4";
  const roofExterior = "#2f435a";
  const skyHalfW = Math.max(7.2, wingX - 0.8);
  const skyZMin = stair.zTop + 0.5;
  const skyZMax = halfD - southBridgeD - 0.5;
  const skyD = Math.max(6, skyZMax - skyZMin);
  const skyCZ = (skyZMin + skyZMax) / 2;

  // Main gallery ceiling slabs go into `s` (`level.solid`) so 3rd-person camera NEVER pokes outside the roof!
  s.box(ceilingCol, hallW + 1.6, 0.45, skyZMin - -halfD + 0.8, 0, ROOF_Y + 0.22, (-halfD - 0.4 + skyZMin) / 2);
  s.box(ceilingCol, hallW + 1.6, 0.45, halfD + 0.8 - skyZMax, 0, ROOF_Y + 0.22, (skyZMax + halfD + 0.4) / 2);
  s.box(ceilingCol, halfW + 0.8 - skyHalfW, 0.45, skyD + 0.4, -(skyHalfW + halfW + 0.8) / 2, ROOF_Y + 0.22, skyCZ);
  s.box(ceilingCol, halfW + 0.8 - skyHalfW, 0.45, skyD + 0.4, (skyHalfW + halfW + 0.8) / 2, ROOF_Y + 0.22, skyCZ);

  roofShapes.box(gold, skyHalfW * 2 + 0.4, 0.36, 0.38, 0, ROOF_Y, skyZMin);
  roofShapes.box(gold, skyHalfW * 2 + 0.4, 0.36, 0.38, 0, ROOF_Y, skyZMax);
  roofShapes.box(gold, 0.38, 0.36, skyD + 0.4, -skyHalfW, ROOF_Y, skyCZ);
  roofShapes.box(gold, 0.38, 0.36, skyD + 0.4, skyHalfW, ROOF_Y, skyCZ);
  for (const frac of [-0.3, 0, 0.3]) {
    roofShapes.box(gold, skyHalfW * 2, 0.22, 0.22, 0, ROOF_Y + 0.72, skyCZ + frac * skyD);
    roofShapes.box(gold, 0.22, 0.22, skyD, frac * skyHalfW * 2, ROOF_Y + 0.72, skyCZ);
  }
  s.box(roofExterior, hallW + 2.4, 0.55, hallD + 2.4, 0, ROOF_Y + 0.75, 0);
  roofShapes.add(
    new T.ConeGeometry(Math.max(hallW, hallD) * 0.48, 3.4, 4).rotateY(Math.PI / 4).scale(1.15, 1, hallD / hallW),
    roofExterior,
    0,
    ROOF_Y + 2.5,
    0,
  );

  addChandelier(roofShapes, 0, ROOF_Y + 0.65, skyCZ, 2.1);
  addChandelier(roofShapes, 0, ROOF_Y + 0.65, (-halfD + stair.zTop) / 2, 1.45);
  addChandelier(roofShapes, -wingCenterX, ROOF_Y, artworks[4].viewAt[2], 1.35);
  addChandelier(roofShapes, wingCenterX, ROOF_Y, artworks[5].viewAt[2], 1.35);
  addChandelier(roofShapes, -wingCenterX, F1_H, artworks[0].viewAt[2], 1.05);
  addChandelier(roofShapes, wingCenterX, F1_H, artworks[2].viewAt[2], 1.05);
  addChandelier(roofShapes, wingCenterX, F1_H, artworks[3].viewAt[2], 1.05);

  // Merge ALL extra themed rooms (WC + 3 Stalls, Royal Dining Hall, Kitchen, T2 Cafe) AND Outdoor Courtyard/Street
  // directly into `s` & `decor` BEFORE calling `s.mesh()` -> 100% camera-blocking with ZERO extra draw calls!
  const extraRooms = createMuseumRooms(spec, s, decor, group);
  const exitArea = createMuseumExit(spec, s, decor, group);

  const solid = s.mesh();
  const decorMesh = decor.mesh();
  decorMesh.castShadow = false;
  decorMesh.receiveShadow = true;
  const roofMesh = roofShapes.mesh();
  roofMesh.castShadow = false;
  roofMesh.receiveShadow = true;

  const skylightMat = new T.MeshBasicMaterial({
    color: "#bce4ff",
    transparent: true,
    opacity: 0.36,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const skylightPane = new T.Mesh(new T.PlaneGeometry(skyHalfW * 2, skyD).rotateX(Math.PI / 2), skylightMat);
  skylightPane.position.set(0, ROOF_Y + 0.82, skyCZ);
  group.add(solid, decorMesh, roofMesh, skylightPane);

  // =========================================================================
  // 10. DYNAMIC EXIT DOUBLE DOORS & EMISSIVE SECURITY BEACONS (Only 2 PointLights total!)
  // =========================================================================
  const doorMat = new T.MeshStandardMaterial({ color: "#5e2c1e", roughness: 0.65, metalness: 0.18 });
  const doorGeo = new T.BoxGeometry(exitGate.halfW - 0.04, 3.55, 0.22);
  const leftDoorPivot = new T.Group();
  leftDoorPivot.position.set(-exitGate.halfW, 1.78, halfD - 0.04);
  const leftDoor = new T.Mesh(doorGeo, doorMat);
  leftDoor.position.set(exitGate.halfW / 2, 0, 0);
  leftDoorPivot.add(leftDoor);
  const rightDoorPivot = new T.Group();
  rightDoorPivot.position.set(exitGate.halfW, 1.78, halfD - 0.04);
  const rightDoor = new T.Mesh(doorGeo, doorMat);
  rightDoor.position.set(-exitGate.halfW / 2, 0, 0);
  rightDoorPivot.add(rightDoor);

  const exitBeaconMat = new T.MeshBasicMaterial({ color: "#e53e3e" });
  const exitBeacon = new T.Mesh(new T.BoxGeometry(2.6, 0.34, 0.26), exitBeaconMat);
  exitBeacon.position.set(0, 4.02, halfD - 0.16);
  const exitLight = new T.PointLight("#ff4444", 3.2, 10, 1.3);
  exitLight.position.set(0, 3.5, halfD - 1.1);

  const jailBeaconMat = new T.MeshBasicMaterial({ color: "#3b82f6" });
  const jailBeacon = new T.Mesh(new T.BoxGeometry(0.45, 0.24, 1.6), jailBeaconMat);
  jailBeacon.position.set(jail.barsX + 0.4, 4.25, jail.corridorZ);
  const corrStrip = new T.Mesh(new T.BoxGeometry(3.2, 0.12, 0.45), new T.MeshBasicMaterial({ color: "#e0f2fe" }));
  corrStrip.position.set(corrCX, F1_H - 0.06, jail.corridorZ);

  // Warm even gallery lighting using HemisphereLight + 1 central chandelier PointLight!
  const fillLight = new T.HemisphereLight("#fff7e8", "#c8b79f", 0.58);
  const hallLight = new T.PointLight("#fff2d4", 9.5, 44 * spec.scale, 1.0);
  hallLight.position.set(0, 7.6, skyCZ);
  group.add(leftDoorPivot, rightDoorPivot, exitBeacon, exitLight, jailBeacon, corrStrip, fillLight, hallLight);

  // =========================================================================
  // 11. DYNAMIC 2D PAINTING CANVASES & UV HALO BORDERS (Paintings ONLY!)
  // =========================================================================
  const displays = new Map<number, FrameDisplay>();
  for (const art of artworks) {
    if (art.kind !== "painting") continue;
    const canvas = document.createElement("canvas");
    canvas.width = PAINT_TEX_SIZE;
    canvas.height = PAINT_TEX_SIZE;
    const ctx = canvas.getContext("2d")!;
    drawPixelsOnCanvas(ctx, art.reference);
    const texture = new T.CanvasTexture(canvas);
    texture.magFilter = T.NearestFilter;
    texture.minFilter = T.LinearFilter;
    texture.colorSpace = T.SRGBColorSpace;
    const size = 2.08;
    const mesh = new T.Mesh(
      new T.PlaneGeometry(size, size),
      new T.MeshStandardMaterial({ map: texture, roughness: 0.72 }),
    );
    mesh.position.set(
      art.at[0] + Math.sin(art.facing) * 0.045,
      art.at[1],
      art.at[2] + Math.cos(art.facing) * 0.045,
    );
    mesh.rotation.y = art.facing;

    const uvMat = new T.MeshBasicMaterial({
      color: "#a855f7",
      transparent: true,
      opacity: 0,
      side: T.DoubleSide,
    });
    const uvBorder = new T.Mesh(new T.RingGeometry(size * 0.56, size * 0.68, 4).rotateZ(Math.PI / 4), uvMat);
    uvBorder.position.copy(mesh.position).add(new T.Vector3(Math.sin(art.facing) * 0.03, 0, Math.cos(art.facing) * 0.03));
    uvBorder.rotation.y = art.facing;
    const basePos = mesh.position.clone();
    group.add(mesh, uvBorder);

    displays.set(art.id, {
      id: art.id,
      mesh,
      basePos,
      facing: art.facing,
      canvas,
      ctx,
      texture,
      renderedPixels: art.reference,
      uvBorder,
      uvMat,
    });
  }

  // Glowing neon UV footprint pool (supports Tầng 1 & Tầng 2 heights!)
  const maxPrints = 48;
  const printGeo = new T.CircleGeometry(0.22, 10).rotateX(-Math.PI / 2);
  const printMat = new T.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.88, depthWrite: false });
  const printMesh = new T.InstancedMesh(printGeo, printMat, maxPrints);
  printMesh.count = 0;
  printMesh.frustumCulled = false;
  group.add(printMesh);

  const actors = createMuseumActors(group);
  const tempM = new T.Matrix4();
  const tempC = new T.Color();
  let doorOpenLerp = 0;

  function syncMuseum(
    m: MuseumView,
    view: SoloView,
    visibility: DollVisibility,
    mesh: DollMesh,
    dt: number,
  ) {
    const viewerHasUv = m.self?.role === "police" && m.self.uvOn;
    for (const artState of m.artworks) {
      // 3D Artifacts (Vase / Crown / Golden Cat / Chalice) & Security Glass Domes disappear once stolen!
      const artifactMesh = artifactMeshes.get(artState.id);
      if (artifactMesh) {
        artifactMesh.visible = !artState.stolen;
        const dome = glassDomeMeshes.get(artState.id);
        if (dome) dome.visible = !artState.stolen;
        continue;
      }

      const disp = displays.get(artState.id);
      if (!disp) continue;
      const desired = artState.stolen && artState.fakePixels ? artState.fakePixels : artworks[artState.id].reference;
      if (disp.renderedPixels !== desired) {
        drawPixelsOnCanvas(disp.ctx, desired);
        disp.texture.needsUpdate = true;
        disp.renderedPixels = desired;
      }

      // Physically slide the wall painting DOWN during `takeoff`, hide off the frame during `bag` (stashed into bag!),
      // and lift the forged painting back UP onto the wall frame during `hang`!
      const activeHeist = m.heists.find(
        (h) => h.artwork === artState.id && (h.stage === "takeoff" || h.stage === "bag" || h.stage === "hang"),
      );
      if (activeHeist?.stage === "bag") {
        disp.mesh.visible = false;
      } else {
        disp.mesh.visible = true;
        if (activeHeist) {
          const drop = activeHeist.stage === "takeoff" ? activeHeist.progress : 1 - activeHeist.progress;
          disp.mesh.position.set(
            disp.basePos.x + Math.sin(disp.facing) * drop * 0.42,
            disp.basePos.y - drop * 0.82,
            disp.basePos.z + Math.cos(disp.facing) * drop * 0.42,
          );
        } else {
          disp.mesh.position.copy(disp.basePos);
        }
      }

      if (artState.detected) {
        disp.uvMat.color.set("#ff3b5c");
        disp.uvMat.opacity = 0.55 + 0.3 * Math.sin(view.seconds * 7);
      } else if (viewerHasUv && artState.stolen) {
        disp.uvMat.color.set("#c084fc");
        disp.uvMat.opacity = 0.25 + ((100 - artState.similarity) / 100) * 0.45;
      } else if (viewerHasUv) {
        disp.uvMat.color.set("#34d399");
        disp.uvMat.opacity = 0.22;
      } else {
        disp.uvMat.opacity = 0;
      }
    }

    const targetDoor = m.exitOpen ? 1 : 0;
    doorOpenLerp += (targetDoor - doorOpenLerp) * Math.min(1, dt * 4.5);
    leftDoorPivot.rotation.y = -doorOpenLerp * 1.35;
    rightDoorPivot.rotation.y = doorOpenLerp * 1.35;
    exitBeaconMat.color.set(m.exitOpen ? "#22c55e" : "#e53e3e");
    exitLight.color.set(m.exitOpen ? "#34d399" : "#ff4444");
    exitLight.intensity = m.exitOpen ? 6.2 + 1.5 * Math.sin(view.seconds * 5) : 3.0;
    jailBeaconMat.color.set(m.jailed.length > 0 && Math.sin(view.seconds * 6) > 0 ? "#ef4444" : "#3b82f6");
    if (m.panicLeft > 0) {
      const strobe = Math.sin(view.seconds * 11) > 0;
      hallLight.color.set(strobe ? "#ff4d4d" : "#ffba52");
      hallLight.intensity = strobe ? 12.5 : 8.5;
    } else {
      hallLight.color.set("#fff2d4");
      hallLight.intensity = 9.5;
    }

    const nPrints = Math.min(maxPrints, m.prints.length);
    printMesh.count = nPrints;
    for (let i = 0; i < nPrints; i++) {
      const pt = m.prints[i];
      tempM.makeScale(0.75, 1, 1.25).setPosition(pt.x, pt.y + 0.045, pt.z);
      printMesh.setMatrixAt(i, tempM);
      tempC.set(ART_PALETTE[pt.color] ?? "#c084fc").lerp(UV_PRINT_TINT, 0.55);
      printMesh.setColorAt(i, tempC);
    }
    if (nPrints > 0) {
      printMesh.instanceMatrix.needsUpdate = true;
      if (printMesh.instanceColor) printMesh.instanceColor.needsUpdate = true;
    }

    extraRooms.sync(m, view.seconds, dt);
    exitArea.sync(m, view.seconds, dt);
    actors.sync(m, view, visibility, mesh, dt);
  }

  return {
    group,
    solid,
    moving: new T.Group(),
    bush: new T.Group(),
    syncMuseum,
    release() {
      extraRooms.dispose();
      exitArea.dispose();
      actors.dispose();
      glassMat.dispose();
      laserRingMat.dispose();
      domeGeo.dispose();
      laserRingGeo.dispose();
      for (const d of displays.values()) {
        d.texture.dispose();
        d.uvMat.dispose();
      }
      skylightMat.dispose();
      skylightPane.geometry.dispose();
      doorGeo.dispose();
      doorMat.dispose();
      exitBeaconMat.dispose();
      jailBeaconMat.dispose();
      printGeo.dispose();
      printMat.dispose();
    },
  };
}
