import { F1_H, ARCH_H, ROOF_Y } from "../../../../logic/solo/maps/museum-heights";
import * as T from "three";
import type { MuseumSpec } from "../../../../logic/solo/maps/museum";
import type { MuseumView } from "../../../../logic/solo/museum/simulation";
import { solidShapes, type Shapes } from "../../solid-shapes";

const DISCO_COLORS = ["#f43f5e", "#a855f7", "#3b82f6", "#22c55e", "#eab308", "#06b6d4"];

/**
 * Interactive rooms, large porcelain toilets, benches/chairs, Tầng 2 Disco Dance Floor,
 * and animated swinging doors for Bảo Tàng Hoàng Gia.
 *
 * All static walls, floors, ceilings, counters, tables, and stall partitions are emitted directly
 * into the caller's shared `s` (`level.solid`) and `decor` batches BEFORE `s.mesh()` is built ->
 * 100% camera-blocking (ZERO seeing outside the map!) and ZERO extra draw calls / ZERO extra PointLights!
 */
export function createMuseumRooms(spec: MuseumSpec, s: Shapes, decor: Shapes, parent: T.Group) {
  const { wc, dining, kitchen, dance, jail, seats, cafeTables } = spec;
  const roomGroup = new T.Group();
  const disposables: (T.BufferGeometry | T.Material)[] = [];

  // =========================================================================
  // 1. SPACIOUS WC RESTROOM ANNEX (Open archway — NO main door; 3 private stalls!)
  // =========================================================================
  const wcW = wc.maxX - wc.minX;
  const wcD = wc.maxZ - wc.minZ;
  const wcCX = (wc.minX + wc.maxX) / 2;
  // Solid camera-blocking floor, outer walls, and ceiling slab!
  s.box("#e2f3f0", wcW, 0.8, wcD, wcCX, -0.4, wc.z);
  s.box("#d9ece9", 0.6, F1_H, wcD + 0.8, wc.maxX + 0.3, F1_H / 2, wc.z);
  s.box("#d9ece9", wcW + 0.6, F1_H, 0.6, wcCX, F1_H / 2, wc.minZ - 0.3);
  s.box("#d9ece9", wcW + 0.6, F1_H, 0.6, wcCX, F1_H / 2, wc.maxZ + 0.3);
  s.box("#f8fafc", wcW + 0.8, 0.48, wcD + 0.8, wcCX, F1_H + 0.24, wc.z);

  // Clean mint checkerboard WC floor tiles across expanded 11.4m × 11.6m room
  for (let gx = 0; gx < 8; gx++) {
    for (let gz = 0; gz < 8; gz++) {
      if ((gx + gz) % 2 === 0) {
        decor.box("#bde3dc", 1.36, 0.015, 1.38, wc.minX + 0.72 + gx * 1.42, 0.008, wc.minZ + 0.74 + gz * 1.44);
      }
    }
  }
  // Open teal WC entrance archway trim (NO outer door!)
  decor.box("#0d9488", 0.32, ARCH_H, 0.26, wc.minX + 0.06, ARCH_H / 2, wc.z - wc.archHalfW - 0.12);
  decor.box("#0d9488", 0.32, ARCH_H, 0.26, wc.minX + 0.06, ARCH_H / 2, wc.z + wc.archHalfW + 0.12);
  decor.box("#0d9488", 0.36, 0.32, wc.archHalfW * 2 + 0.5, wc.minX + 0.06, ARCH_H, wc.z);

  // Triple vanity counter (solid), 3 porcelain basins, chrome faucets & huge wall mirror on North WC wall
  const sinkX = wc.minX + 3.6;
  s.box("#e2e8f0", 5.6, 0.88, 0.82, sinkX, 0.44, wc.minZ + 0.52);
  decor.box("#ffffff", 5.7, 0.08, 0.9, sinkX, 0.9, wc.minZ + 0.52);
  for (const dx of [-1.7, 0, 1.7]) {
    decor.add(new T.CylinderGeometry(0.34, 0.28, 0.1, 10), "#bae6fd", sinkX + dx, 0.94, wc.minZ + 0.52);
    decor.box("#64748b", 0.08, 0.22, 0.14, sinkX + dx, 1.05, wc.minZ + 0.22);
  }
  decor.box("#94a3b8", 5.2, 1.32, 0.08, sinkX, 2.02, wc.minZ + 0.08);
  decor.box("#7dd3fc", 5.02, 1.14, 0.1, sinkX, 2.02, wc.minZ + 0.1);

  // Solid stall privacy dividers + front jamb walls (camera-blocking!)
  const stallDepth = wc.maxX - wc.stallFrontX;
  const stallMidX = (wc.stallFrontX + wc.maxX) / 2;
  s.box("#94a3b8", stallDepth, 2.7, 0.18, stallMidX, 1.35, wc.z - 1.9);
  s.box("#94a3b8", stallDepth, 2.7, 0.18, stallMidX, 1.35, wc.z + 1.9);
  for (const st of wc.stalls) {
    const nLen = st.z - st.doorHalfW - st.minZ;
    const sLen = st.maxZ - (st.z + st.doorHalfW);
    if (nLen > 0.12) s.box("#94a3b8", 0.2, 2.7, nLen, wc.stallFrontX, 1.35, st.minZ + nLen / 2);
    if (sLen > 0.12) s.box("#94a3b8", 0.2, 2.7, sLen, wc.stallFrontX, 1.35, st.maxZ - sLen / 2);
    // Overhead stall door lintel bar
    decor.box("#64748b", 0.22, 0.14, st.doorHalfW * 2 + 0.24, wc.stallFrontX, 2.68, st.z);
  }

  // 3 LARGE, Lật Đật-Proportioned 3D Porcelain Toilets (Bồn cầu to, dễ nhìn, ngồi không xuyên tường!)
  for (const seat of seats) {
    if (seat.kind !== "toilet") continue;
    const [tx, ty, tz] = seat.at;
    // Chunky cistern tank flush near East wall (+0.62 from bowl center -> plenty of space for doll's back & hat!)
    decor.box("#ffffff", 0.42, 1.08, 0.88, tx + 0.62, ty + 0.8, tz);
    decor.box("#e2e8f0", 0.46, 0.08, 0.94, tx + 0.62, ty + 1.36, tz);
    // Chrome flush button on top + side flush lever
    decor.add(new T.CylinderGeometry(0.08, 0.08, 0.06, 8), "#94a3b8", tx + 0.62, ty + 1.42, tz);
    decor.box("#94a3b8", 0.08, 0.08, 0.22, tx + 0.56, ty + 1.18, tz - 0.5);
    // Upright open porcelain toilet lid resting cleanly against the tank
    decor.box("#f8fafc", 0.08, 0.72, 0.78, tx + 0.36, ty + 0.9, tz);
    // Wide sturdy pedestal + spacious porcelain bowl & thick seat ring (top at y = 0.54!)
    decor.add(new T.CylinderGeometry(0.32, 0.38, 0.2, 12), "#f1f5f9", tx, ty + 0.1, tz);
    decor.add(new T.CylinderGeometry(0.46, 0.32, 0.34, 14), "#ffffff", tx, ty + 0.34, tz);
    decor.add(new T.TorusGeometry(0.4, 0.085, 8, 14).rotateX(Math.PI / 2), "#e2e8f0", tx, ty + 0.5, tz);
    decor.add(new T.CircleGeometry(0.34, 12).rotateX(-Math.PI / 2), "#38bdf8", tx, ty + 0.44, tz);
    // Toilet paper roll mounted on the stall's North wall
    decor.add(new T.CylinderGeometry(0.09, 0.09, 0.16, 8).rotateX(Math.PI / 2), "#ffffff", tx - 0.25, ty + 0.82, tz - 1.72);
  }

  // 3 Individual Swinging Private WC Stall Doors (synced 1:1 with `m.wcStallAngles[i]`)!
  const stallDoorGeo = new T.BoxGeometry(0.12, 2.48, wc.stalls[0].doorHalfW * 2 - 0.06);
  const stallDoorMat = new T.MeshStandardMaterial({ color: "#e0f2fe", roughness: 0.5 });
  const knobGeo = new T.SphereGeometry(0.065, 8, 8);
  const knobMat = new T.MeshStandardMaterial({ color: "#facc15", metalness: 0.7, roughness: 0.25 });
  const indicatorGeo = new T.BoxGeometry(0.16, 0.14, 0.18);
  const openIndMat = new T.MeshBasicMaterial({ color: "#22c55e" });
  const closedIndMat = new T.MeshBasicMaterial({ color: "#ef4444" });
  disposables.push(stallDoorGeo, stallDoorMat, knobGeo, knobMat, indicatorGeo, openIndMat, closedIndMat);

  const wcStallPivots: T.Group[] = [];
  const wcStallBadges: T.Mesh[] = [];
  for (const st of wc.stalls) {
    const pivot = new T.Group();
    pivot.position.set(st.hingeAt.x, 0, st.hingeAt.z);
    const doorMesh = new T.Mesh(stallDoorGeo, stallDoorMat);
    doorMesh.position.set(0, 1.32, st.doorHalfW);
    const knobOut = new T.Mesh(knobGeo, knobMat);
    knobOut.position.set(-0.09, 1.15, st.doorHalfW * 1.72);
    const knobIn = new T.Mesh(knobGeo, knobMat);
    knobIn.position.set(0.09, 1.15, st.doorHalfW * 1.72);
    const badge = new T.Mesh(indicatorGeo, closedIndMat);
    badge.position.set(0, 1.62, st.doorHalfW);
    pivot.add(doorMesh, knobOut, knobIn, badge);
    roomGroup.add(pivot);
    wcStallPivots.push(pivot);
    wcStallBadges.push(badge);
  }

  // =========================================================================
  // 2. ROYAL DINING HALL (PHÒNG ĂN HOÀNG GIA) + MUSEUM KITCHEN (NHÀ BẾP)
  // =========================================================================
  const dkTotalW = kitchen.maxX - dining.minX;
  const dkD = dining.maxZ - dining.minZ;
  const dkCX = (dining.minX + kitchen.maxX) / 2;
  const dW = dining.maxX - dining.minX;
  const dCX = (dining.minX + dining.maxX) / 2;
  const kW = kitchen.maxX - kitchen.minX;
  const kCX = (kitchen.minX + kitchen.maxX) / 2;

  // Solid camera-blocking floors, outer walls, divider wall, and ceiling slabs!
  s.box("#b88450", dW, 0.8, dkD, dCX, -0.4, dining.z); // Dining warm oak floor
  s.box("#e5e7eb", kW, 0.8, dkD, kCX, -0.4, kitchen.z); // Kitchen light tile floor
  s.box("#f3e8d4", 0.6, F1_H, dkD + 0.8, kitchen.maxX + 0.3, F1_H / 2, dining.z);
  s.box("#f3e8d4", dkTotalW + 0.6, F1_H, 0.6, dkCX, F1_H / 2, dining.minZ - 0.3);
  s.box("#f3e8d4", dkTotalW + 0.6, F1_H, 0.6, dkCX, F1_H / 2, dining.maxZ + 0.3);
  s.box("#f5efe4", dkTotalW + 0.8, 0.48, dkD + 0.8, dkCX, F1_H + 0.24, dining.z);

  // Dining <-> Kitchen shared partition wall with wide pass-through archway
  const dkNorthLen = kitchen.z - kitchen.archHalfW - kitchen.minZ;
  const dkSouthLen = kitchen.maxZ - (kitchen.z + kitchen.archHalfW);
  s.box("#ede3d2", 0.4, F1_H, dkNorthLen, kitchen.minX, F1_H / 2, kitchen.minZ + dkNorthLen / 2);
  s.box("#ede3d2", 0.4, F1_H, dkSouthLen, kitchen.minX, F1_H / 2, kitchen.maxZ - dkSouthLen / 2);
  s.box("#ede3d2", 0.4, F1_H - ARCH_H, kitchen.archHalfW * 2, kitchen.minX, (F1_H + ARCH_H) / 2, kitchen.z);
  decor.box("#dca73b", 0.48, 0.16, kitchen.archHalfW * 2 + 0.24, kitchen.minX, 3.3, kitchen.z);

  // Royal Dining Hall entrance gold archway trim + expansive crimson carpet + mahogany wainscot
  decor.box("#dca73b", 0.34, ARCH_H, 0.26, dining.minX + 0.06, ARCH_H / 2, dining.z - dining.archHalfW - 0.12);
  decor.box("#dca73b", 0.34, ARCH_H, 0.26, dining.minX + 0.06, ARCH_H / 2, dining.z + dining.archHalfW + 0.12);
  decor.box("#dca73b", 0.38, 0.3, dining.archHalfW * 2 + 0.5, dining.minX + 0.06, ARCH_H, dining.z);
  decor.box("#7c2d12", 8.4, 0.025, 6.8, dCX, 0.014, dining.z);
  decor.box("#dca73b", 8.65, 0.018, 7.05, dCX, 0.009, dining.z);
  decor.box("#6f442c", dW - 0.2, 1.05, 0.12, dCX, 0.52, dining.minZ + 0.06);
  decor.box("#6f442c", dW - 0.2, 1.05, 0.12, dCX, 0.52, dining.maxZ - 0.06);

  // Grand Royal Banquet Table (5.4m × 2.0m solid slab matching Rapier collider 1:1!) + 6 place settings & golden candlesticks
  const tb = dining.table;
  s.box("#5c341d", tb.w, 0.14, tb.d, tb.x, 0.83, tb.z);
  s.box("#4a2614", tb.w - 0.5, 0.76, tb.d - 0.45, tb.x, 0.38, tb.z);
  decor.box("#9e2634", tb.w + 0.08, 0.02, 0.62, tb.x, 0.91, tb.z);
  for (const px of [tb.x - 1.75, tb.x, tb.x + 1.75]) {
    for (const pz of [tb.z - 0.65, tb.z + 0.65]) {
      decor.add(new T.CylinderGeometry(0.22, 0.18, 0.04, 10), "#ffffff", px, 0.92, pz);
    }
  }
  for (const cx of [tb.x - 1.1, tb.x + 1.1]) {
    decor.add(new T.CylinderGeometry(0.055, 0.11, 0.38, 8), "#dca73b", cx, 1.1, tb.z);
    decor.add(new T.SphereGeometry(0.08, 6, 6), "#fef08a", cx, 1.32, tb.z);
  }
  // Golden fruit bowl centerpiece
  decor.add(new T.CylinderGeometry(0.28, 0.16, 0.16, 10), "#dca73b", tb.x, 0.99, tb.z);
  decor.add(new T.SphereGeometry(0.1, 6, 6), "#ef4444", tb.x - 0.08, 1.11, tb.z);
  decor.add(new T.SphereGeometry(0.1, 6, 6), "#22c55e", tb.x + 0.09, 1.1, tb.z + 0.06);

  // Spacious Museum Kitchen (10.6m × 11.6m): classic black-and-white checkered floor tiles
  for (let gx = 0; gx < 8; gx++) {
    for (let gz = 0; gz < 8; gz++) {
      if ((gx + gz) % 2 === 0) {
        decor.box("#334155", 1.28, 0.015, 1.38, kitchen.minX + 0.68 + gx * 1.32, 0.008, kitchen.minZ + 0.74 + gz * 1.44);
      }
    }
  }
  // Stainless Steel Prep Counters (solid matching Rapier colliders 1:1!), 6-Burner Double Stove, Pots & Tall Double-Door Fridge!
  const kMidX = (kitchen.minX + kitchen.maxX) / 2 - 0.6;
  // North prep counter + cutting boards & stacked chef plates
  s.box("#94a3b8", 6.8, 0.92, 1.04, kMidX, 0.46, kitchen.minZ + 0.62);
  decor.box("#e2e8f0", 6.88, 0.08, 1.1, kMidX, 0.96, kitchen.minZ + 0.62);
  decor.box("#b45309", 0.9, 0.06, 0.56, kMidX - 1.6, 1.03, kitchen.minZ + 0.62);
  decor.add(new T.SphereGeometry(0.12, 6, 6), "#ef4444", kMidX - 1.4, 1.12, kitchen.minZ + 0.62);
  decor.add(new T.SphereGeometry(0.11, 6, 6), "#22c55e", kMidX - 1.8, 1.11, kitchen.minZ + 0.56);
  decor.add(new T.CylinderGeometry(0.28, 0.28, 0.28, 10), "#f8fafc", kMidX + 1.5, 1.14, kitchen.minZ + 0.62);
  // South counter + glowing 6-burner industrial double stove & copper/steel cooking pots!
  s.box("#94a3b8", 6.8, 0.92, 1.04, kMidX, 0.46, kitchen.maxZ - 0.62);
  decor.box("#e2e8f0", 6.88, 0.08, 1.1, kMidX, 0.96, kitchen.maxZ - 0.62);
  decor.box("#1e293b", 2.8, 0.08, 0.88, kMidX + 0.3, 1.02, kitchen.maxZ - 0.62);
  for (const bx of [-0.88, 0, 0.88]) {
    for (const bz of [-0.2, 0.2]) {
      decor.add(new T.CylinderGeometry(0.15, 0.15, 0.03, 10), "#f97316", kMidX + 0.3 + bx, 1.07, kitchen.maxZ - 0.62 + bz);
    }
  }
  decor.add(new T.CylinderGeometry(0.26, 0.24, 0.32, 10), "#b45309", kMidX + 1.18, 1.24, kitchen.maxZ - 0.82);
  decor.add(new T.CylinderGeometry(0.22, 0.2, 0.24, 10), "#cbd5e1", kMidX - 0.58, 1.2, kitchen.maxZ - 0.42);
  // Tall Double-Door Silver Refrigerator (NE corner of Kitchen, solid!)
  s.box("#cbd5e1", 1.2, 2.4, 1.8, kitchen.maxX - 0.68, 1.2, kitchen.z - 2.6);
  decor.box("#64748b", 0.08, 2.36, 0.06, kitchen.maxX - 1.3, 1.2, kitchen.z - 2.6);
  decor.box("#475569", 0.08, 0.65, 0.06, kitchen.maxX - 1.32, 1.6, kitchen.z - 2.42);
  decor.box("#475569", 0.08, 0.65, 0.06, kitchen.maxX - 1.32, 1.6, kitchen.z - 2.78);
  // East sink/prep counter
  s.box("#94a3b8", 1.04, 0.92, 4.4, kitchen.maxX - 0.58, 0.46, kitchen.z + 1.5);
  decor.box("#e2e8f0", 1.1, 0.08, 4.46, kitchen.maxX - 0.58, 0.96, kitchen.z + 1.5);
  decor.box("#38bdf8", 0.62, 0.06, 1.3, kitchen.maxX - 0.58, 1.01, kitchen.z + 1.5);

  // =========================================================================
  // 3. LARGE UPSTAIRS DISCO DANCE FLOOR ON TẦNG 2 (6.2m × 6.2m, 6×6 pulsing tiles!)
  // =========================================================================
  decor.box("#1e1b4b", 6.5, 0.036, 6.5, dance.x, dance.y + 0.018, dance.z);
  const tileMats: T.MeshBasicMaterial[] = DISCO_COLORS.map((hex) => new T.MeshBasicMaterial({ color: hex }));
  disposables.push(...tileMats);
  const discoTileGeo = new T.BoxGeometry(0.96, 0.04, 0.96);
  disposables.push(discoTileGeo);
  for (let gx = 0; gx < 6; gx++) {
    for (let gz = 0; gz < 6; gz++) {
      const idx = gx * 6 + gz;
      const tileMesh = new T.Mesh(discoTileGeo, tileMats[idx % tileMats.length]);
      tileMesh.position.set(dance.floorMinX + 0.52 + gx * 1.03, dance.y + 0.03, dance.floorMinZ + 0.52 + gz * 1.03);
      roomGroup.add(tileMesh);
    }
  }
  // Larger Spinning Faceted Disco Ball suspended from Tầng 2 ceiling + glowing neon corner trim!
  const ballGeo = new T.IcosahedronGeometry(0.64, 1);
  const ballMat = new T.MeshStandardMaterial({
    color: "#e2e8f0",
    metalness: 0.85,
    roughness: 0.15,
    emissive: "#a855f7",
    emissiveIntensity: 0.45,
  });
  const discoBall = new T.Mesh(ballGeo, ballMat);
  discoBall.position.set(dance.x, dance.y + 3.78, dance.z);
  const rodGeo = new T.CylinderGeometry(0.035, 0.035, ROOF_Y - dance.y - 3.78, 6);
  const rodMat = new T.MeshBasicMaterial({ color: "#94a3b8" });
  const discoRod = new T.Mesh(rodGeo, rodMat);
  discoRod.position.set(dance.x, (ROOF_Y + dance.y + 3.78) / 2, dance.z);
  disposables.push(ballGeo, ballMat, rodGeo, rodMat);
  roomGroup.add(discoBall, discoRod);

  // =========================================================================
  // 4. TẦNG 2 WEST CAFE LOUNGE TABLES (Solid!) + ALL VELVET BENCHES & CHAIRS
  // =========================================================================
  for (const t of cafeTables) {
    s.add(new T.CylinderGeometry(0.12, 0.24, 0.8, 10), "#4a2614", t.x, dance.y + 0.4, t.z);
    s.add(new T.CylinderGeometry(0.56, 0.56, 0.08, 12), "#8c5332", t.x, dance.y + 0.84, t.z);
    // Cute ceramic coffee cup & saucer on each cafe table
    decor.add(new T.CylinderGeometry(0.14, 0.12, 0.03, 8), "#f8fafc", t.x + 0.14, dance.y + 0.9, t.z - 0.1);
    decor.add(new T.CylinderGeometry(0.08, 0.07, 0.14, 8), "#ffffff", t.x + 0.14, dance.y + 0.97, t.z - 0.1);
  }

  // Interactive Velvet Gallery Benches & Wooden Dining/Cafe Chairs (cushion top = floorY + 0.52m!)
  for (const seat of seats) {
    const [bx, by, bz] = seat.at;
    if (seat.kind === "bench") {
      decor.box("#5a321b", 2.32, 0.36, 0.82, bx, by + 0.2, bz, seat.yaw);
      decor.box("#9e2634", 2.2, 0.14, 0.76, bx, by + 0.45, bz, seat.yaw);
      decor.box("#dca73b", 2.38, 0.06, 0.86, bx, by + 0.04, bz, seat.yaw);
    } else if (seat.kind === "chair") {
      // Sturdy wooden dining / cafe chair with crimson cushion (top = 0.52m) & backrest behind!
      decor.box("#5c341d", 0.72, 0.44, 0.72, bx, by + 0.22, bz, seat.yaw);
      decor.box("#9e2634", 0.66, 0.1, 0.66, bx, by + 0.47, bz, seat.yaw);
      const backX = bx - Math.sin(seat.yaw) * 0.33;
      const backZ = bz - Math.cos(seat.yaw) * 0.33;
      decor.box("#5c341d", 0.72, 0.74, 0.1, backX, by + 0.82, backZ, seat.yaw);
    }
  }

  // =========================================================================
  // 5. SWINGING STEEL PRISON CELL GATE!
  // =========================================================================
  const jailGatePivot = new T.Group();
  const gateHalf = 1.15;
  jailGatePivot.position.set(jail.barsX, 0, jail.corridorZ - gateHalf);
  const gateShapes = solidShapes();
  gateShapes.box("#334155", 0.18, 0.16, gateHalf * 2 - 0.06, 0, 3.91, gateHalf);
  gateShapes.box("#334155", 0.18, 0.16, gateHalf * 2 - 0.06, 0, 0.14, gateHalf);
  gateShapes.box("#334155", 0.16, 0.14, gateHalf * 2 - 0.06, 0, 1.65, gateHalf);
  for (let i = 0; i < 5; i++) {
    const bz = 0.18 + (i / 4) * (gateHalf * 2 - 0.36);
    gateShapes.add(new T.CylinderGeometry(0.055, 0.055, 3.8, 6), "#64748b", 0, 2.02, bz);
  }
  gateShapes.box("#facc15", 0.24, 0.32, 0.22, 0.14, 1.52, gateHalf * 1.65);
  const jailGateMesh = gateShapes.mesh();
  jailGateMesh.castShadow = false;
  jailGatePivot.add(jailGateMesh);
  disposables.push(jailGateMesh.geometry, jailGateMesh.material as T.Material);

  roomGroup.add(jailGatePivot);
  parent.add(roomGroup);

  const tempColor = new T.Color();
  let lastBeat = -1;

  function sync(m: MuseumView, seconds: number, dt: number) {
    // Rotate all 3 individual WC stall doors + Prison Cell Gate smoothly to match live physics bodies!
    for (let i = 0; i < wcStallPivots.length; i++) {
      wcStallPivots[i].rotation.y = m.wcStallAngles[i] ?? 0;
      wcStallBadges[i].material = m.wcStallOpen[i] ? openIndMat : closedIndMat;
    }
    jailGatePivot.rotation.y = -m.jailDoorAngle;

    // Spin Tầng 2 Disco Ball & pulse Disco Floor tiles on the beat!
    discoBall.rotation.y += dt * 1.4;
    const beat = Math.floor(seconds * 2.6);
    if (beat !== lastBeat) {
      lastBeat = beat;
      for (let i = 0; i < tileMats.length; i++) {
        tempColor.set(DISCO_COLORS[(i + beat) % DISCO_COLORS.length]);
        tileMats[i].color.copy(tempColor);
      }
    }
  }

  return {
    sync,
    dispose() {
      parent.remove(roomGroup);
      for (const d of disposables) d.dispose();
    },
  };
}
