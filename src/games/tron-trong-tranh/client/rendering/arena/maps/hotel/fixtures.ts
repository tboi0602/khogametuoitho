import * as T from "three";
import {
  balloonPillars,
  giantPenguin,
  hotelSize,
  suites,
} from "../../../../../logic/maps/hotel";
import type { Scenery } from "../../scenery";
import { placard } from "../../props/placard";

/**
 * Architectural & festive fixtures for Penguin Hotel:
 * - Dark mahogany coffered ceiling beams + glowing warm globe chandeliers
 * - Octagonal brass stanchions & drooping red velvet ropes encircling the Giant Penguin
 * - Colorful triangle party bunting draped across the mezzanine wooden balcony
 * - Blue-and-yellow spiral balloon columns/pillars (exact match to orig-hotel.jpg!)
 * - Suite number gold placards, reception signage & bathroom illuminated mirrors
 */
export function hotelFixtures(room: T.Group, { box, beam, flag, glow, add }: Scenery) {
  const { height: h } = hotelSize;
  const gold = 0xdcb04c;
  const velvetRed = 0xa81c2e;
  const navy = 0x1a3970;

  // --- 1. Dark Mahogany Coffered Lobby Ceiling Beams & Glowing Chandeliers ---
  for (const x of [-8.4, -4.2, 0, 4.2, 8.4]) {
    box(x, h - 0.14, -8.25, 0.28, 0.28, 21.4, 0x3b2113, "mahogany");
  }
  for (const z of [-16.5, -11.4, -6.3, -1.2]) {
    box(0, h - 0.14, z, 17.6, 0.28, 0.28, 0x3b2113, "mahogany");
  }
  // Two ornate warm crystal/globe lobby chandeliers hanging over the centerpiece & entrance
  for (const z of [-11.4, -2.5]) {
    beam([0, h, z], [0, 6.25, z], 0.04, gold, "brass");
    add(new T.TorusGeometry(1.15, 0.055, 8, 24).rotateX(Math.PI / 2), 0, 6.25, z, gold, "brass");
    add(new T.TorusGeometry(0.62, 0.045, 8, 18).rotateX(Math.PI / 2), 0, 6.6, z, gold, "brass");
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const gx = Math.cos(a) * 1.15;
      const gz = z + Math.sin(a) * 1.15;
      beam([0, 6.6, z], [gx, 6.25, gz], 0.022, gold, "brass");
      glow([gx, 6.38, gz], 0.14, 0xfff6dc, 0xffd584);
    }
    glow([0, 6.18, z], 0.24, 0xfff7e2, 0xffda90);
  }

  // Warm corridor & wing wall sconces
  for (const x of [-10, -2, 2, 10]) {
    box(x, 3.05, 5.45, 0.16, 0.28, 0.12, gold, "brass");
    glow([x, 3.22, 5.34], 0.11, 0xfff4d4, 0xffd27a);
  }
  for (const z of [-13.5, -3.5]) {
    glow([-12.4, 4.02, z], 0.2, 0xfff5d8, 0xffd688);
  }
  glow([12.4, 4.02, -10.5], 0.2, 0xfff5d8, 0xffd688);

  // --- 2. Brass Stanchions & Drooping Red Velvet Ropes Around Giant Penguin ---
  const { x: px, z: pz } = giantPenguin;
  const ropeR = 2.48;
  const postCount = 8;
  for (let i = 0; i < postCount; i++) {
    const a0 = (i * Math.PI * 2) / postCount + Math.PI / 8;
    const a1 = ((i + 1) * Math.PI * 2) / postCount + Math.PI / 8;
    const x0 = px + Math.cos(a0) * ropeR;
    const z0 = pz + Math.sin(a0) * ropeR;
    const x1 = px + Math.cos(a1) * ropeR;
    const z1 = pz + Math.sin(a1) * ropeR;
    // Weighted brass stanchion base, upright pole & ball finial
    add(new T.CylinderGeometry(0.14, 0.18, 0.06, 12), x0, 0.03, z0, gold, "brass");
    beam([x0, 0.06, z0], [x0, 0.92, z0], 0.028, gold, "brass");
    add(new T.SphereGeometry(0.055, 10, 8), x0, 0.95, z0, gold, "brass");
    // Catenary sagging red velvet rope between neighbouring posts (4 segments)
    const segs = 4;
    for (let k = 0; k < segs; k++) {
      const t0 = k / segs;
      const t1 = (k + 1) / segs;
      const sag0 = Math.sin(t0 * Math.PI) * 0.24;
      const sag1 = Math.sin(t1 * Math.PI) * 0.24;
      beam(
        [x0 + (x1 - x0) * t0, 0.88 - sag0, z0 + (z1 - z0) * t0],
        [x0 + (x1 - x0) * t1, 0.88 - sag1, z0 + (z1 - z0) * t1],
        0.032,
        velvetRed,
        "fabric",
      );
    }
  }

  // --- 3. Party Bunting Pennants Draped Along Mezzanine Wooden Balcony (orig-hotel.jpg!) ---
  const buntingColors = [0x2662cc, 0xf2c836, 0xebeff6, 0xd8323e, 0x3aa856];
  const flagCount = 24;
  for (let i = 0; i < flagCount; i++) {
    const t0 = i / flagCount;
    const t1 = (i + 1) / flagCount;
    const x0 = -5.0 + t0 * 10.0;
    const x1 = -5.0 + t1 * 10.0;
    const xm = (x0 + x1) * 0.5;
    const dip = Math.sin(((t0 + t1) * 0.5) * Math.PI) * 0.18;
    const yTop = 3.55 - dip;
    flag(
      [x0, yTop, -15.82],
      [x1, yTop, -15.82],
      [xm, yTop - 0.36, -15.82],
      buntingColors[i % buntingColors.length],
      "fabric",
    );
  }
  beam([-5.0, 3.56, -15.82], [5.0, 3.56, -15.82], 0.015, 0xf2eee4);

  // --- 4. Iconic Blue-and-Yellow Balloon Columns (single InstancedMesh for silky FPS!) ---
  const balloonColors = [0x1f56c8, 0xf2c22e, 0x3b84e6, 0xffd648];
  const perPillar = 16;
  const balloonGeo = new T.SphereGeometry(0.24, 10, 8);
  const balloonMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.24,
    metalness: 0.04,
  });
  const balloons = new T.InstancedMesh(
    balloonGeo,
    balloonMat,
    balloonPillars.length * perPillar,
  );
  const m = new T.Matrix4();
  const c = new T.Color();
  let bIdx = 0;
  for (const [bx, bz, by] of balloonPillars) {
    // Support pole inside balloon column
    beam([bx, by, bz], [bx, by + 2.4, bz], 0.025, 0xd4d9e0, "metal");
    for (let k = 0; k < perPillar; k++) {
      const layer = Math.floor(k / 4);
      const a = (k % 4) * (Math.PI / 2) + layer * 0.78;
      const rx = bx + Math.cos(a) * 0.2;
      const rz = bz + Math.sin(a) * 0.2;
      const ry = by + 0.32 + layer * 0.44 + (k % 2) * 0.08;
      m.makeTranslation(rx, ry, rz);
      balloons.setMatrixAt(bIdx, m);
      balloons.setColorAt(bIdx, c.setHex(balloonColors[(layer + (k % 4)) % balloonColors.length]));
      bIdx++;
    }
  }
  balloons.instanceMatrix.needsUpdate = true;
  if (balloons.instanceColor) balloons.instanceColor.needsUpdate = true;
  balloons.computeBoundingSphere();
  balloons.matrixAutoUpdate = false;
  balloons.updateMatrix();
  room.add(balloons);

  // --- 5. Illuminated Bathroom Vanity Mirrors & Glass Shower Partition ---
  const mirrorMat = new T.MeshStandardMaterial({
    color: 0xdcebf2,
    roughness: 0.08,
    metalness: 0.88,
  });
  for (const mz of [8.4, 10.2]) {
    const mirror = new T.Mesh(new T.BoxGeometry(0.05, 1.05, 0.92), mirrorMat);
    mirror.position.set(15.72, 1.62, mz);
    mirror.matrixAutoUpdate = false;
    mirror.updateMatrix();
    room.add(mirror);
    glow([15.65, 2.22, mz], 0.09, 0xffffff, 0xfff4ea);
  }
  // Frosted glass shower partition beside tub
  const glassPane = new T.Mesh(
    new T.BoxGeometry(0.06, 2.15, 1.6),
    new T.MeshStandardMaterial({
      color: 0xe6f4fa,
      roughness: 0.12,
      metalness: 0.1,
      transparent: true,
      opacity: 0.35,
    }),
  );
  glassPane.position.set(12.2, 1.08, 13.5);
  glassPane.matrixAutoUpdate = false;
  glassPane.updateMatrix();
  room.add(glassPane);

  // --- 6. Royal-Blue & Gold Hotel Signage (flush against wall faces) ---
  placard(room, "KHÁCH SẠN CÁNH CỤT", -0.6, 2.25, -4.985, 5.4, navy, gold);
  placard(room, "LỄ TÂN", -12.4, 2.95, -18.985, 3.6, navy, gold);
  placard(room, "HÀNH LÝ", 12.4, 2.95, -18.985, 3.8, navy, gold);
  for (const [i, sx] of suites.entries()) {
    placard(room, `PHÒNG ${101 + i}`, sx, 3.45, 5.485, 2.4, navy, gold, Math.PI);
  }
  placard(room, "PHÒNG TẮM", 12, 3.45, 5.485, 2.7, 0x7a1c2d, gold, Math.PI);
}
