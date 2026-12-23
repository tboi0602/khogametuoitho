import * as T from "three";
import {
  barn,
  cowCutouts,
  ibcTotes,
  pumpkins,
  sheepCutouts,
  silo,
  tractor,
} from "../../../../../logic/maps/farm";
import type { Scenery } from "../../scenery";
import { placard } from "../../props/placard";

function makeCowCutoutTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 384;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, 512, 384);

  // Classic Holstein dairy cow side-profile cutout
  g.save();
  // Legs
  g.fillStyle = "#f2efe6";
  for (const [lx, lw] of [
    [122, 32],
    [168, 28],
    [332, 30],
    [378, 32],
  ]) {
    g.fillRect(lx, 232, lw, 134);
    g.fillStyle = "#2b2826";
    g.fillRect(lx - 2, 348, lw + 4, 20);
    g.fillStyle = "#f2efe6";
  }
  // Main barrel body
  g.fillStyle = "#f5f2ea";
  g.beginPath();
  g.roundRect(108, 108, 308, 152, 56);
  g.fill();
  // Neck & head
  g.beginPath();
  g.moveTo(126, 132);
  g.lineTo(66, 86);
  g.lineTo(36, 132);
  g.lineTo(68, 190);
  g.lineTo(138, 208);
  g.closePath();
  g.fill();
  // Pink muzzle & snout
  g.fillStyle = "#eca3a6";
  g.beginPath();
  g.ellipse(48, 150, 26, 20, -0.2, 0, Math.PI * 2);
  g.fill();
  // Horns & ear
  g.fillStyle = "#dfd4b8";
  g.beginPath();
  g.moveTo(82, 86);
  g.lineTo(94, 54);
  g.lineTo(106, 84);
  g.fill();
  g.fillStyle = "#202224";
  g.beginPath();
  g.ellipse(104, 104, 24, 11, 0.35, 0, Math.PI * 2);
  g.fill();

  // Iconic black Holstein cow spots (high-contrast camo spots!)
  g.fillStyle = "#1c1f22";
  const spots: Array<[number, number, number, number, number]> = [
    [186, 156, 56, 44, 0.2],
    [282, 134, 48, 38, -0.3],
    [346, 178, 52, 42, 0.15],
    [232, 212, 34, 26, -0.15],
    [82, 112, 20, 18, 0.1],
    [136, 294, 16, 26, 0],
    [392, 276, 18, 28, 0],
  ];
  for (const [sx, sy, rx, ry, rot] of spots) {
    g.beginPath();
    g.ellipse(sx, sy, rx, ry, rot, 0, Math.PI * 2);
    g.fill();
  }
  // Udder & tail
  g.fillStyle = "#ebb2b2";
  g.beginPath();
  g.ellipse(314, 260, 32, 18, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#f2efe6";
  g.lineWidth = 10;
  g.beginPath();
  g.moveTo(410, 148);
  g.quadraticCurveTo(446, 190, 434, 255);
  g.stroke();
  g.fillStyle = "#1c1f22";
  g.beginPath();
  g.ellipse(434, 262, 11, 18, 0.1, 0, Math.PI * 2);
  g.fill();

  // Eye & nostrils
  g.fillStyle = "#ffffff";
  g.beginPath();
  g.arc(76, 116, 6, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#111";
  g.beginPath();
  g.arc(74, 116, 3.5, 0, Math.PI * 2);
  g.arc(40, 146, 3, 0, Math.PI * 2);
  g.arc(54, 152, 3, 0, Math.PI * 2);
  g.fill();

  // Subtle plywood cutout outline rim
  g.globalCompositeOperation = "source-atop";
  g.strokeStyle = "rgba(85, 62, 32, 0.35)";
  g.lineWidth = 4;
  g.strokeRect(10, 10, 492, 364);
  g.restore();

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function makeSheepCutoutTexture() {
  const c = document.createElement("canvas");
  c.width = 384;
  c.height = 320;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, 384, 320);

  // Dark wooden cutout legs
  g.fillStyle = "#2b2928";
  for (const lx of [108, 144, 236, 270]) {
    g.fillRect(lx, 206, 20, 98);
  }
  // Fluffy scalloped cloud-like white fleece
  g.fillStyle = "#f6f3e8";
  const puffs: Array<[number, number, number]> = [
    [136, 140, 48],
    [194, 122, 54],
    [252, 138, 50],
    [278, 178, 42],
    [232, 198, 44],
    [168, 198, 46],
    [118, 180, 42],
    [196, 166, 56],
  ];
  for (const [px, py, r] of puffs) {
    g.beginPath();
    g.arc(px, py, r, 0, Math.PI * 2);
    g.fill();
  }
  // Subtle wool shading curves
  g.strokeStyle = "#dbd5c4";
  g.lineWidth = 4;
  for (const [px, py, r] of puffs.slice(0, 5)) {
    g.beginPath();
    g.arc(px, py, r * 0.65, 0.4, 2.4);
    g.stroke();
  }
  // Charcoal sheep head & ears
  g.fillStyle = "#2a2c30";
  g.beginPath();
  g.ellipse(82, 148, 34, 26, -0.25, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.ellipse(104, 124, 18, 9, -0.6, 0, Math.PI * 2);
  g.fill();
  // Wool top-knot & cute bright eye
  g.fillStyle = "#f6f3e8";
  g.beginPath();
  g.arc(92, 122, 16, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#ffffff";
  g.beginPath();
  g.arc(72, 142, 6, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#111";
  g.beginPath();
  g.arc(70, 142, 3.2, 0, Math.PI * 2);
  g.fill();

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

/**
 * Hero sculptural props & signature 2D standees of Indoor Country:
 * - 2D wooden cutout Dairy Cows & Fluffy Sheep with warm yellow wooden A-frame easel supports
 * - Classic Red Barn gambrel roof, white X-braced door frames & loft lantern
 * - Silver steel tubular cages wrapping green IBC water totes
 * - Conical corrugated grain silo cap & maintenance ladder
 * - Sculpted ribbed orange pumpkins with stems + vintage tractor wheels & grille
 */
export function farmCutouts(room: T.Group, { add, box, beam, glow }: Scenery) {
  // --- 1. 2D Wooden Cutout Dairy Cows & Sheep with Yellow A-Frame Easels ---
  const cowTex = makeCowCutoutTexture();
  const cowMat = new T.MeshStandardMaterial({
    map: cowTex,
    alphaTest: 0.45,
    side: T.DoubleSide,
    roughness: 0.72,
  });
  const sheepTex = makeSheepCutoutTexture();
  const sheepMat = new T.MeshStandardMaterial({
    map: sheepTex,
    alphaTest: 0.45,
    side: T.DoubleSide,
    roughness: 0.85,
  });
  const easelColor = 0xd6b05c; // Warm yellow-pine wooden easel strut (visible in orig-farm.jpg!)

  const addCutout = (
    x: number,
    z: number,
    yaw: number,
    w: number,
    h: number,
    mat: T.MeshStandardMaterial,
  ) => {
    // Double-layered plywood card (slight 3.5 cm thickness feel)
    const board = new T.Mesh(new T.PlaneGeometry(w, h), mat);
    board.position.set(x, h / 2, z);
    board.rotation.y = yaw;
    board.castShadow = true;
    board.receiveShadow = true;
    board.matrixAutoUpdate = false;
    board.updateMatrix();
    room.add(board);

    // Yellow-wood A-frame easel legs propping the cutout up from behind!
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const backX = -sin;
    const backZ = -cos;
    const sideX = cos;
    const sideZ = -sin;
    for (const s of [-0.34 * w, 0.34 * w]) {
      const top = [x + sideX * s + backX * 0.04, h * 0.62, z + sideZ * s + backZ * 0.04];
      const foot = [x + sideX * s + backX * 0.56, 0.04, z + sideZ * s + backZ * 0.56];
      const base = [x + sideX * s + backX * 0.04, 0.04, z + sideZ * s + backZ * 0.04];
      beam(top, foot, 0.028, easelColor, "wood");
      beam(base, foot, 0.026, easelColor, "wood");
      beam(base, top, 0.024, easelColor, "wood");
    }
  };

  for (const [x, z, yaw] of cowCutouts) {
    addCutout(x, z, yaw, 1.95, 1.44, cowMat);
  }
  for (const [x, z, yaw] of sheepCutouts) {
    addCutout(x, z, yaw, 1.18, 0.94, sheepMat);
  }

  // --- 2. Classic Red Barn Gambrel Roof, White X-Braces & Loft Sign ---
  const { x: bx, z: bz, w: bw, d: bd } = barn;
  const cream = 0xf4f0e4;
  const roofDark = 0x2d3740;
  for (const s of [-1, 1]) {
    // Lower steep gambrel slope meeting the upper roof cleanly at the knee (dx = 3.35, y = 6.76)
    add(
      new T.BoxGeometry(3.04, 0.22, bd + 0.6).rotateZ(-s * 0.6514),
      bx + s * 4.55,
      5.835,
      bz,
      roofDark,
      "metal",
    );
    add(
      new T.BoxGeometry(3.55, 0.22, bd + 0.6).rotateZ(-s * 0.26),
      bx + s * 1.72,
      7.18,
      bz,
      roofDark,
      "metal",
    );
    // White gable fascia trim on south barn front
    beam([bx + s * 5.75, 4.92, bz + bd / 2 + 0.16], [bx + s * 3.35, 6.72, bz + bd / 2 + 0.16], 0.11, cream);
    beam([bx + s * 3.35, 6.72, bz + bd / 2 + 0.16], [bx, 7.58, bz + bd / 2 + 0.16], 0.11, cream);
  }
  // Red barn front gable infill & iconic white loft hay-window X-frame (matching orig-farm.jpg!)
  for (let i = 0; i < 11; i++) {
    const t = i / 10;
    const span = (1 - t * 0.85) * (bw - 0.6);
    box(bx, 5.12 + i * 0.22, bz + bd / 2, span, 0.23, 0.2, 0xffffff, "barn_red");
  }
  // White X-braced loft window panel above main barn door
  const wx = 9.8,
    wy = 5.9,
    wz = bz + bd / 2 + 0.14;
  box(wx, wy, wz, 2.3, 0.14, 0.12, cream);
  box(wx, wy + 1.1, wz, 2.3, 0.14, 0.12, cream);
  box(wx - 1.1, wy + 0.55, wz, 0.14, 1.2, 0.12, cream);
  box(wx + 1.1, wy + 0.55, wz, 0.14, 1.2, 0.12, cream);
  beam([wx - 1.05, wy + 0.05, wz], [wx + 1.05, wy + 1.05, wz], 0.055, cream);
  beam([wx - 1.05, wy + 1.05, wz], [wx + 1.05, wy + 0.05, wz], 0.055, cream);

  // White X-braced side barn door panels flanking the main entrance
  for (const [x0, x1] of [
    [6.4, 7.75],
    [11.85, 14.55],
  ]) {
    const zf = bz + bd / 2 + 0.14;
    beam([x0, 0.25, zf], [x1, 4.55, zf], 0.065, cream);
    beam([x0, 4.55, zf], [x1, 0.25, zf], 0.065, cream);
  }
  // Warm glowing barn entrance lamps
  glow([7.8, 4.2, bz + bd / 2 + 0.28], 0.16, 0xfff3d0, 0xffd27a);
  glow([11.8, 4.2, bz + bd / 2 + 0.28], 0.16, 0xfff3d0, 0xffd27a);
  placard(room, "CHUỒNG ĐỎ", 9.8, 4.55, bz + bd / 2 + 0.18, 3.4, 0x7e221b, 0xfff6dc);

  // --- 3. Metallic Silver Tubular Wire Cages for Green IBC Water Totes ---
  const cageSilver = 0xd6dde0;
  for (const [x, z, y] of ibcTotes) {
    const hw = 0.61,
      hd = 0.55,
      y0 = y + 0.14,
      y1 = y + 1.24;
    // Vertical corner & mid posts
    for (const sx of [-hw, 0, hw]) {
      for (const sz of [-hd, hd]) {
        beam([x + sx, y0, z + sz], [x + sx, y1, z + sz], 0.018, cageSilver, "metal");
      }
    }
    // Horizontal tubular rings
    for (const ry of [y0 + 0.06, y0 + 0.42, y0 + 0.78, y1 - 0.04]) {
      beam([x - hw, ry, z + hd], [x + hw, ry, z + hd], 0.018, cageSilver, "metal");
      beam([x - hw, ry, z - hd], [x + hw, ry, z - hd], 0.018, cageSilver, "metal");
      beam([x - hw, ry, z - hd], [x - hw, ry, z + hd], 0.018, cageSilver, "metal");
      beam([x + hw, ry, z - hd], [x + hw, ry, z + hd], 0.018, cageSilver, "metal");
    }
    // Top screw fill cap & bottom black outlet tap
    add(new T.CylinderGeometry(0.14, 0.14, 0.08, 12), x, y1 + 0.04, z, 0x222628, "metal");
    box(x, y0 + 0.14, z + hd + 0.03, 0.16, 0.16, 0.08, 0x222628, "metal");
  }

  // --- 4. Corrugated Metal Grain Silo Roof Cone, Hoops & Ladder ---
  const { x: sx, z: sz, radius: sr, height: sh } = silo;
  add(
    new T.ConeGeometry(sr + 0.14, 1.45, 22),
    sx,
    sh + 0.72,
    sz,
    0x566066,
    "metal",
  );
  add(new T.CylinderGeometry(0.28, 0.34, 0.34, 14), sx, sh + 1.5, sz, 0x3b4246, "metal");
  for (let y = 0.9; y < sh; y += 0.95) {
    add(
      new T.TorusGeometry(sr + 0.03, 0.025, 6, 24).rotateX(Math.PI / 2),
      sx,
      y,
      sz,
      0x343b3f,
      "metal",
    );
  }
  // Vertical maintenance ladder climbing front-east face of the silo
  for (const dx of [-0.22, 0.22]) {
    beam([sx + dx, 0.3, sz + sr + 0.08], [sx + dx, sh, sz + sr + 0.08], 0.022, 0xbec7cc, "metal");
  }
  for (let y = 0.6; y < sh; y += 0.42) {
    beam([sx - 0.22, y, sz + sr + 0.08], [sx + 0.22, y, sz + sr + 0.08], 0.016, 0xbec7cc, "metal");
  }

  // --- 5. Sculpted Bright Orange Ribbed Pumpkins ---
  for (const [px, pz, r, py] of pumpkins) {
    for (let k = 0; k < 5; k++) {
      const a = (k * Math.PI) / 5;
      const lobe = new T.SphereGeometry(r * 0.82, 10, 8).scale(1.18, 0.78, 0.72).rotateY(a);
      add(lobe, px, py + r * 0.64, pz, 0xe87a22, "grain");
    }
    add(new T.CylinderGeometry(r * 0.11, r * 0.16, r * 0.44, 7), px, py + r * 1.28, pz, 0x3e6f2c, "wood");
  }

  // --- 6. Compact Vintage Farm Tractor Wheels, Grille & Headlights ---
  const { x: tx, z: tz } = tractor;
  const tireInk = 0x222328;
  for (const side of [-1, 1]) {
    for (const [dx, r] of [
      [-1.38, 0.62],
      [1.32, 0.96],
    ]) {
      const wxT = tx + dx;
      const wzT = tz + side * 0.96;
      beam([wxT, r, wzT - 0.22], [wxT, r, wzT + 0.22], r, tireInk);
      beam([wxT, r, wzT], [wxT, r, wzT + side * 0.25], r * 0.56, 0xf2bc2e, "metal");
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        add(
          new T.BoxGeometry(0.11, r * 0.22, 0.48).rotateZ(a),
          wxT + r * Math.cos(a),
          r + r * Math.sin(a),
          wzT,
          0x2f3038,
        );
      }
    }
  }
  for (let i = 0; i < 6; i++) {
    box(tx - 2.04, 1.66, tz - 0.44 + i * 0.175, 0.06, 0.64, 0.06, tireInk, "metal");
  }
  for (const s of [-1, 1]) {
    glow([tx - 2.08, 1.88, tz + s * 0.62], 0.11, 0xfff5d4, 0xffd778);
  }
}
