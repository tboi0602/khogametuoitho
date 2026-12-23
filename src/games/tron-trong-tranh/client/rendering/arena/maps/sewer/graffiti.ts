import * as T from "three";
import { bridges, canal, cones, pallets, sewerSize } from "../../../../../logic/maps/sewer";
import type { Scenery } from "../../scenery";
import { placard } from "../../props/placard";

function makeGraffitiTexture(word: string, primary: string, secondary: string, accent: string) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, 512, 256);

  // Colorful spray-paint mist halo behind street tag
  const grad = g.createRadialGradient(256, 128, 24, 256, 128, 220);
  grad.addColorStop(0, accent);
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 256);

  // Wildstyle bubble spray-paint drips & arrows
  g.fillStyle = secondary;
  for (let i = 0; i < 16; i++) {
    const x = 44 + i * 28;
    const h = 18 + ((i * 29) % 44);
    g.fillRect(x, 165, 5, h);
    g.beginPath();
    g.arc(x + 2.5, 165 + h, 4, 0, Math.PI * 2);
    g.fill();
  }

  // Bold tilted street-art typography with black outline
  g.save();
  g.translate(256, 136);
  g.rotate(-0.07);
  g.font = "900 84px Impact, 'Arial Black', sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineWidth = 16;
  g.strokeStyle = "#16141a";
  g.strokeText(word, 0, 0);
  g.fillStyle = primary;
  g.fillText(word, 0, 0);
  g.lineWidth = 4;
  g.strokeStyle = secondary;
  g.strokeText(word, -3, -3);
  g.restore();

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

/**
 * Street graffiti murals, wooden shipping pallet slats, bright orange traffic cones,
 * bridge grates and industrial signage for Sewer (matching orig-sewer.jpg!).
 */
export function sewerGraffiti(room: T.Group, { add, box, beam }: Scenery) {
  const { left, right } = sewerSize;

  // --- 1. Vibrant Multi-Color Street Graffiti Murals Flush on Aged Brick Walls ---
  const murals: Array<[string, string, string, string, number, number, number, number, number]> = [
    ["SEWER", "#ff3ba8", "#35e4ff", "rgba(216,42,255,0.34)", -5.2, 2.3, 12.885, 3.6, Math.PI],
    ["DRIP!", "#76ff38", "#ffae24", "rgba(92,240,68,0.30)", 6.2, 2.3, 12.885, 3.4, Math.PI],
    ["HIDE", "#32e2ff", "#ff4a88", "rgba(50,226,255,0.30)", -17.985, 2.4, 7.8, 4.2, Math.PI / 2],
    ["NEON", "#ff48c4", "#ffe436", "rgba(220,56,255,0.36)", 0, 4.9, 20.985, 4.4, Math.PI],
    ["ZONE 7", "#ffbb2e", "#ff4252", "rgba(255,140,42,0.28)", 17.985, 2.4, -8.4, 3.8, -Math.PI / 2],
    ["TOXIC", "#a8ff36", "#2ed4ff", "rgba(128,255,64,0.28)", -17.985, 2.4, -8.4, 3.8, Math.PI / 2],
  ];
  for (const [word, c1, c2, halo, x, y, z, w, yaw] of murals) {
    const tex = makeGraffitiTexture(word, c1, c2, halo);
    const decal = new T.Mesh(
      new T.PlaneGeometry(w, w * 0.5),
      new T.MeshStandardMaterial({
        map: tex,
        transparent: true,
        roughness: 0.78,
        depthWrite: false,
      }),
    );
    decal.position.set(x, y, z);
    decal.rotation.y = yaw;
    decal.matrixAutoUpdate = false;
    decal.updateMatrix();
    room.add(decal);
  }

  // --- 2. Crisp Bright-Orange Reflective Traffic Cones ---
  for (const [cx, cz] of cones) {
    box(cx, 0.025, cz, 0.36, 0.05, 0.36, 0x26282c, "metal");
    add(new T.ConeGeometry(0.14, 0.54, 12), cx, 0.32, cz, 0xf25b1a, "grain");
    add(new T.CylinderGeometry(0.088, 0.105, 0.1, 12), cx, 0.36, cz, 0xf4f6f8, "grain");
  }

  // --- 3. Detailed Slatted Top Decking on Wooden Shipping Pallet Stacks ---
  for (const [px, pz, tiers] of pallets) {
    const topY = tiers * 0.24 + 0.01;
    for (let i = -2; i <= 2; i++) {
      box(px, topY, pz + i * 0.28, 1.84, 0.02, 0.16, 0xb59464, "wood");
    }
  }

  // --- 4. Bridge Grating & Canal Edge Hazard Stripes ---
  for (const bx of bridges) {
    for (let i = 0; i < 15; i++) {
      box(bx, 0.156, 5.45 + i * 0.33, 2.55, 0.01, 0.09, 0x6c757a, "metal");
    }
    for (const z of [2.715, 12.885]) {
      placard(
        room,
        bx === 0 ? "KÊNH BÙN" : bx < 0 ? "HẦM  A" : "HẦM  B",
        bx,
        3.95,
        z,
        3.1,
        0x22272c,
        0xf2b028,
        z > 4 ? Math.PI : 0,
      );
    }
  }
  for (let x = left + 0.6; x < right; x += 1.2) {
    box(x, 0.082, canal.z - canal.width / 2 - 0.14, 0.56, 0.004, 0.22, 0xd99b26, "metal");
  }

  // --- 5. Lineup Brick Wall Sign & Hazard Bars (flush on z = -5.00 wall face) ---
  placard(room, "CỐNG NGẦM · KHU 07", -0.6, 2.55, -4.985, 5.2, 0x242126, 0xf2b028);
  for (const x of [-4.2, 3.0]) {
    for (let i = 0; i < 7; i++) {
      box(x, 0.22 + i * 0.45, -4.975, 0.24, 0.18, 0.04, i % 2 ? 0x222528 : 0xd99b26, "metal");
    }
  }

  // --- 6. Green Wire Mesh Cage Trim on Storage Crates ---
  for (const cx of [-16.2, 16.2]) {
    const cz = 1.2;
    for (const dx of [-0.63, 0, 0.63]) {
      beam([cx + dx, 0, cz - 0.56], [cx + dx, 1.14, cz - 0.56], 0.018, 0x4ad468, "metal");
      beam([cx + dx, 0, cz + 0.56], [cx + dx, 1.14, cz + 0.56], 0.018, 0x4ad468, "metal");
    }
  }
}
