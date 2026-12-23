import * as T from "three";
import {
  backroomsSize,
  coatRacks,
  roadSigns,
  vending,
} from "../../../../../logic/maps/backrooms";
import type { Scenery } from "../../scenery";
import { placard } from "../../props/placard";

function makeFakeWindowTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 384;
  const g = c.getContext("2d")!;
  // Surreal painted blue-sky arched fake Backrooms window (orig-backrooms.jpg background-left!)
  g.fillStyle = "#c8bc6a";
  g.fillRect(0, 0, 256, 384);
  g.save();
  g.beginPath();
  g.moveTo(24, 360);
  g.lineTo(24, 130);
  g.arc(128, 130, 104, Math.PI, 0);
  g.lineTo(232, 360);
  g.closePath();
  g.clip();
  const sky = g.createLinearGradient(0, 20, 0, 360);
  sky.addColorStop(0, "#75c6f2");
  sky.addColorStop(1, "#d8f2ff");
  g.fillStyle = sky;
  g.fillRect(0, 0, 256, 384);
  // Soft fake cloud puffs
  g.fillStyle = "rgba(255,255,255,0.85)";
  g.beginPath();
  g.arc(92, 150, 36, 0, Math.PI * 2);
  g.arc(138, 140, 44, 0, Math.PI * 2);
  g.arc(180, 158, 30, 0, Math.PI * 2);
  g.fill();
  g.restore();
  // Crisp white arched wooden mullion window frame
  g.strokeStyle = "#f2efe4";
  g.lineWidth = 14;
  g.beginPath();
  g.moveTo(24, 360);
  g.lineTo(24, 130);
  g.arc(128, 130, 104, Math.PI, 0);
  g.lineTo(232, 360);
  g.closePath();
  g.stroke();
  g.lineWidth = 8;
  g.beginPath();
  g.moveTo(128, 28);
  g.lineTo(128, 360);
  g.moveTo(24, 165);
  g.lineTo(232, 165);
  g.moveTo(24, 265);
  g.lineTo(232, 265);
  g.stroke();

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function makeRoadSignTexture(kind: "speed" | "parking" | "arrow" | "stop") {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, 256, 256);

  if (kind === "speed") {
    g.fillStyle = "#f6f6f2";
    g.beginPath();
    g.arc(128, 128, 114, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 24;
    g.strokeStyle = "#d42626";
    g.stroke();
    g.fillStyle = "#1a1c22";
    g.font = "900 112px sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("30", 128, 136);
  } else if (kind === "parking") {
    g.fillStyle = "#1d5ec4";
    g.beginPath();
    g.roundRect(16, 16, 224, 224, 24);
    g.fill();
    g.strokeStyle = "#ffffff";
    g.lineWidth = 12;
    g.stroke();
    g.fillStyle = "#ffffff";
    g.font = "900 148px sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("P", 128, 136);
  } else if (kind === "arrow") {
    g.fillStyle = "#1d60c8";
    g.beginPath();
    g.arc(128, 128, 114, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#ffffff";
    g.lineWidth = 10;
    g.stroke();
    g.fillStyle = "#ffffff";
    g.fillRect(58, 108, 92, 40);
    g.beginPath();
    g.moveTo(140, 70);
    g.lineTo(208, 128);
    g.lineTo(140, 186);
    g.closePath();
    g.fill();
  } else {
    g.fillStyle = "#cc2226";
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 8;
      const x = 128 + Math.cos(a) * 114;
      const y = 128 + Math.sin(a) * 114;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
    g.fill();
    g.strokeStyle = "#ffffff";
    g.lineWidth = 10;
    g.stroke();
    g.fillStyle = "#ffffff";
    g.font = "900 66px sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("STOP", 128, 134);
  }

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

/**
 * Level 0 liminal dressing matching orig-backrooms.jpg:
 * - Acoustic drop-ceiling tile grid + instanced buzzing (and occasional dead) fluorescent panels
 * - Fake arched blue-sky windows nestled between white Roman columns
 * - Wooden bentwood coat racks with curved hooks & splayed feet
 * - Vivid street/road traffic signs ("30", "P", blue arrow, STOP) leaning against walls
 * - Soda vending machine drinks & vintage leaning bicycle wheels
 */
export function levelZeroDecor(room: T.Group, { add, box, beam }: Scenery) {
  const { height: h } = backroomsSize;

  // --- 1. Acoustic Drop-Ceiling Grid & Buzzing Fluorescent Panels (Level 0 only) ---
  const litMat = new T.MeshStandardMaterial({
    color: 0xfffbe4,
    emissive: 0xfff2b8,
    emissiveIntensity: 1.55,
    roughness: 0.25,
  });
  const coords: Array<[number, number]> = [];
  for (let x = -14; x <= 10; x += 4) {
    for (let z = -14; z <= 4; z += 4) {
      // Leave a couple dead fluorescent fixtures for authentic liminal mood
      if ((Math.abs(x * 3 + z * 5) % 11) === 0) continue;
      coords.push([x, z]);
    }
  }
  const panels = new T.InstancedMesh(new T.BoxGeometry(1.28, 0.04, 0.62), litMat, coords.length);
  const m = new T.Matrix4();
  coords.forEach(([x, z], i) => {
    m.makeTranslation(x, h - 0.02, z);
    panels.setMatrixAt(i, m);
  });
  panels.instanceMatrix.needsUpdate = true;
  panels.computeBoundingSphere();
  panels.matrixAutoUpdate = false;
  panels.updateMatrix();
  room.add(panels);

  // Subtle acoustic drop-ceiling T-bar grid over Level 0
  for (let x = -16; x <= 11.5; x += 1.6) {
    box(x, h - 0.006, -5.0, 0.03, 0.012, 22.0, 0xb8b08a, "plaster");
  }
  for (let z = -16; z <= 6; z += 1.6) {
    box(-2.25, h - 0.006, z, 27.5, 0.012, 0.03, 0xb8b08a, "plaster");
  }

  // --- 2. Fake Arched Blue-Sky Windows Framed Between White Roman Columns ---
  const winTex = makeFakeWindowTexture();
  const winMat = new T.MeshStandardMaterial({
    map: winTex,
    emissive: 0x9cd8f5,
    emissiveIntensity: 0.35,
    roughness: 0.4,
  });
  for (const wx of [-4.1, 4.1]) {
    const win = new T.Mesh(new T.PlaneGeometry(1.72, 2.38), winMat);
    win.position.set(wx, 1.95, -15.985);
    win.matrixAutoUpdate = false;
    win.updateMatrix();
    room.add(win);
  }

  // --- 3. Sculpted Wooden Bentwood Coat Racks (exact orig-backrooms.jpg centerpiece!) ---
  const rackWood = 0x734420;
  for (const [rx, rz] of coatRacks) {
    beam([rx, 0.05, rz], [rx, 1.88, rz], 0.034, rackWood, "wood");
    add(new T.SphereGeometry(0.055, 8, 6), rx, 1.92, rz, rackWood, "wood");
    // 4 splayed tripod/quad feet & 4 upper bentwood coat hooks
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + 0.4;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      beam([rx, 0.34, rz], [rx + ca * 0.34, 0.02, rz + sa * 0.34], 0.024, rackWood, "wood");
      beam([rx, 1.68, rz], [rx + ca * 0.24, 1.82, rz + sa * 0.24], 0.018, rackWood, "wood");
      beam(
        [rx + ca * 0.24, 1.82, rz + sa * 0.24],
        [rx + ca * 0.28, 1.94, rz + sa * 0.28],
        0.016,
        rackWood,
        "wood",
      );
    }
    // Middle umbrella ring
    add(
      new T.TorusGeometry(0.18, 0.015, 6, 16).rotateX(Math.PI / 2),
      rx,
      0.66,
      rz,
      rackWood,
      "wood",
    );
  }

  // --- 4. Colorful Street / Road Traffic Sign Clusters ---
  const signTexCache = new Map<string, T.CanvasTexture>();
  for (const [sx, sz, yaw, kind] of roadSigns) {
    let tex = signTexCache.get(kind);
    if (!tex) {
      tex = makeRoadSignTexture(kind);
      signTexCache.set(kind, tex);
    }
    beam([sx, 0, sz], [sx, 1.62, sz], 0.025, 0x8d959b, "metal");
    const signGroup = new T.Group();
    const frontFace = new T.Mesh(
      new T.PlaneGeometry(0.68, 0.68),
      new T.MeshStandardMaterial({
        map: tex,
        alphaTest: 0.4,
        roughness: 0.38,
        metalness: 0.22,
      }),
    );
    frontFace.position.z = 0.014;
    const backFace = new T.Mesh(
      new T.PlaneGeometry(0.68, 0.68),
      new T.MeshStandardMaterial({
        map: tex,
        alphaTest: 0.4,
        roughness: 0.38,
        metalness: 0.22,
      }),
    );
    backFace.position.z = -0.014;
    backFace.rotation.y = Math.PI;
    signGroup.add(frontFace, backFace);
    signGroup.position.set(sx, 1.48, sz);
    signGroup.rotation.y = yaw;
    signGroup.matrixAutoUpdate = false;
    signGroup.updateMatrix();
    room.add(signGroup);
  }

  // --- 5. Soda Vending Machine Cans & Vintage Leaning Bicycle Wheel ---
  for (const [vx, vz] of vending) {
    placard(room, "S O D A", vx, 2.2, vz + 0.5, 1.18, 0xb82e26, 0xfff8e6);
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 3; j++) {
        box(
          vx - 0.36 + i * 0.24,
          0.86 + j * 0.42,
          vz + 0.53,
          0.16,
          0.26,
          0.12,
          [0xe44633, 0xfabf34, 0x45b07c, 0x4888e0][(i + j) % 4],
          "metal",
          "column",
        );
      }
    }
  }
  // Vintage bicycle wheel leaning against the yellow partition
  add(new T.TorusGeometry(0.42, 0.032, 8, 22).rotateY(0.25), 3.92, 0.44, -8.2, 0x26282e, "metal");
  add(new T.TorusGeometry(0.38, 0.015, 6, 22).rotateY(0.25), 3.92, 0.44, -8.2, 0xcbd2d8, "metal");

  // Lineup Backrooms Zone Header (flush on z = -5.00 wall face)
  placard(room, "LEVEL 0 · BACKROOMS", -0.6, 2.45, -4.985, 5.0, 0x766734, 0xfff8cc);
}
