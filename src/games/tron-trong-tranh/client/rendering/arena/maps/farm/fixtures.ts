import * as T from "three";
import { farmSize } from "../../../../../logic/maps/farm";
import type { Scenery } from "../../scenery";
import { placard } from "../../props/placard";

function makeBackdropTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const g = c.getContext("2d")!;

  // Mottled theatrical aqua-teal studio sky wash (matching orig-farm.jpg)
  const skyGrad = g.createLinearGradient(0, 0, 0, 420);
  skyGrad.addColorStop(0, "#1ea69a");
  skyGrad.addColorStop(0.55, "#3ac4b4");
  skyGrad.addColorStop(1, "#5dd5c2");
  g.fillStyle = skyGrad;
  g.fillRect(0, 0, 1024, 512);

  // Soft hand-painted studio brush clouds / sky mottling
  for (let i = 0; i < 28; i++) {
    const cx = ((i * 157) % 1024);
    const cy = 50 + ((i * 97) % 240);
    const rx = 55 + (i % 4) * 32;
    const ry = 22 + (i % 3) * 16;
    g.fillStyle = i % 2 === 0 ? "rgba(182, 245, 236, 0.24)" : "rgba(22, 138, 128, 0.16)";
    g.beginPath();
    g.ellipse(cx, cy, rx, ry, ((i % 5) - 2) * 0.12, 0, Math.PI * 2);
    g.fill();
  }

  // Two layers of rolling painted studio hills along lower 32% of wall
  const hills: Array<[string, number, number, number]> = [
    ["#3f8c4e", 342, 28, 0.4],
    ["#2f753c", 392, 22, 2.1],
  ];
  for (const [color, baseY, amp, phase] of hills) {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, 512);
    for (let x = 0; x <= 1024; x += 8) {
      const a = (x / 1024) * Math.PI * 2;
      const y =
        baseY +
        Math.sin(a * 3 + phase) * amp +
        Math.cos(a * 2 - phase) * (amp * 0.45);
      g.lineTo(x, y);
    }
    g.lineTo(1024, 512);
    g.closePath();
    g.fill();
  }

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

function makeBalloonTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const g = c.getContext("2d")!;
  const stripes = 14;
  const sw = 512 / stripes;
  for (let i = 0; i < stripes; i++) {
    g.fillStyle = i % 2 === 0 ? "#242c72" : "#f4f5f7";
    g.fillRect(i * sw, 0, sw + 0.5, 256);
  }
  // Subtle blue-white crisscross band near equator (matching orig-farm.jpg)
  g.strokeStyle = "#394499";
  g.lineWidth = 4;
  for (let i = 0; i < stripes; i++) {
    const x = i * sw;
    g.beginPath();
    g.moveTo(x, 96);
    g.lineTo(x + sw, 160);
    g.moveTo(x + sw, 96);
    g.lineTo(x, 160);
    g.stroke();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.RepeatWrapping;
  return tex;
}

/**
 * Enclosed "Indoor Country" theatrical studio envelope:
 * - Dark industrial warehouse ceiling + instanced glowing rectangular LED light panels
 * - Grey sheet-metal HVAC ventilation ducts tucked along the upper north corner
 * - Painted aqua-teal sky + rolling green hills backdrop murals on all 4 studio walls
 * - Glowing green EXIT emergency signs above industrial studio fire doors
 * - Sculpted hanging fluffy white cotton cloud clusters on thin ceiling cables
 * - Hanging blue-and-white vertical-striped hot-air balloon with wicker basket
 */
export function farmFixtures(room: T.Group, { box, beam }: Scenery) {
  const { left, right, front, back, height: h } = farmSize;
  const w = right - left;
  const d = back - front;
  const cz = (front + back) / 2;

  // --- 1. Painted Studio Sky + Rolling Green Hills Backdrop Walls ---
  const muralTex = makeBackdropTexture();
  const muralMat = new T.MeshStandardMaterial({
    map: muralTex,
    roughness: 0.88,
    metalness: 0.02,
  });
  const walls: Array<[number, number, number, number]> = [
    [0, front + 0.02, w, 0],
    [0, back - 0.02, w, Math.PI],
    [left + 0.02, cz, d, Math.PI / 2],
    [right - 0.02, cz, d, -Math.PI / 2],
  ];
  for (const [x, z, span, yaw] of walls) {
    const plane = new T.Mesh(new T.PlaneGeometry(span, h), muralMat);
    plane.position.set(x, h / 2, z);
    plane.rotation.y = yaw;
    plane.receiveShadow = true;
    plane.matrixAutoUpdate = false;
    plane.updateMatrix();
    room.add(plane);
  }

  // --- 2. Dark Industrial Studio Ceiling Beams, HVAC Duct & Recessed LED Panels ---
  // Dark structural ceiling cross-girders
  for (const z of [-12, -5, 2, 8]) {
    box(0, h - 0.12, z, w - 0.1, 0.24, 0.24, 0x2f332c, "metal");
  }
  // Upper north-corner grey HVAC air duct (visible above the clouds in orig-farm.jpg)
  box(-4.5, h - 0.52, front + 0.55, 16, 0.9, 1.0, 0x626a67, "metal");
  for (const x of [-11, -7, -3, 1]) {
    box(x, h - 0.52, front + 1.06, 0.1, 0.94, 0.06, 0x4b5250, "metal");
  }

  // Grid of glowing rectangular white studio LED panels (single InstancedMesh)
  const ledCoords: Array<[number, number]> = [];
  for (const x of [-11, -5.5, 0, 5.5, 11]) {
    for (const z of [-13.5, -8.5, -2, 3.5, 8.5]) {
      ledCoords.push([x, z]);
    }
  }
  const ledGeo = new T.BoxGeometry(1.45, 0.06, 0.72);
  const ledMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xf4fffc,
    emissiveIntensity: 1.9,
    roughness: 0.2,
  });
  const leds = new T.InstancedMesh(ledGeo, ledMat, ledCoords.length);
  const m = new T.Matrix4();
  ledCoords.forEach(([x, z], i) => {
    m.makeTranslation(x, h - 0.03, z);
    leds.setMatrixAt(i, m);
  });
  leds.instanceMatrix.needsUpdate = true;
  leds.computeBoundingSphere();
  leds.matrixAutoUpdate = false;
  leds.updateMatrix();
  room.add(leds);

  // --- 3. Studio Fire Doors & Glowing Green EXIT Signs ---
  const exitMat = new T.MeshStandardMaterial({
    color: 0x38d868,
    emissive: 0x22c855,
    emissiveIntensity: 1.65,
    roughness: 0.3,
  });
  const doorSpecs: Array<[number, number, number]> = [
    [right - 0.08, -2.5, -Math.PI / 2],
    [left + 0.08, -11.5, Math.PI / 2],
  ];
  for (const [x, z, yaw] of doorSpecs) {
    const dir = yaw < 0 ? -1 : 1;
    // Industrial grey steel exit door frame
    box(x, 1.35, z, 0.14, 2.7, 1.45, 0x495354, "metal");
    box(x + dir * 0.06, 1.32, z, 0.06, 2.52, 1.24, 0x677274, "metal");
    // Glowing green EXIT light box above door
    const exitBox = new T.Mesh(new T.BoxGeometry(0.12, 0.32, 0.72), exitMat);
    exitBox.position.set(x + dir * 0.1, 3.05, z);
    exitBox.matrixAutoUpdate = false;
    exitBox.updateMatrix();
    room.add(exitBox);
    placard(room, "EXIT", x + dir * 0.17, 3.05, z, 0.68, 0x168038, 0xffffff, yaw);
  }

  // --- 4. Hanging Sculpted Fluffy White Cotton Clouds (exact centerpiece of orig-farm.jpg) ---
  const cloudMat = new T.MeshStandardMaterial({
    color: 0xfbfdf9,
    emissive: 0xebf2ee,
    emissiveIntensity: 0.42,
    roughness: 0.96,
  });
  const cloudPuffGeo = new T.IcosahedronGeometry(0.68, 2);
  const cloudClusters: Array<[number, number, number, number]> = [
    [-1.2, h - 1.55, -8.5, 1.32], // Hero giant center cotton cloud!
    [-8.4, h - 1.4, -2.6, 1.05],
    [5.4, h - 1.45, 2.2, 1.12],
    [-4.8, h - 1.35, 6.2, 0.95],
    [10.8, h - 1.3, 6.0, 0.88],
  ];
  const puffsPerCloud: Array<[number, number, number, number]> = [
    [0, 0.15, 0, 1.18],
    [-0.78, -0.08, 0.18, 0.96],
    [0.82, -0.05, -0.14, 1.02],
    [-0.32, 0.42, -0.26, 0.85],
    [0.36, 0.36, 0.34, 0.88],
    [0.05, -0.24, 0.56, 0.76],
  ];
  const cloudInst = new T.InstancedMesh(
    cloudPuffGeo,
    cloudMat,
    cloudClusters.length * puffsPerCloud.length,
  );
  const q = new T.Quaternion();
  const pos = new T.Vector3();
  const scl = new T.Vector3();
  let cIdx = 0;
  for (const [cx, cy, czCloud, scale] of cloudClusters) {
    // Thin suspension cables up to the studio ceiling
    for (const dx of [-0.55 * scale, 0.55 * scale]) {
      beam([cx + dx, cy + 0.3, czCloud], [cx + dx, h, czCloud], 0.012, 0x3b3f3d, "metal");
    }
    for (const [ox, oy, oz, ps] of puffsPerCloud) {
      pos.set(cx + ox * scale, cy + oy * scale, czCloud + oz * scale);
      scl.set(scale * ps * 1.12, scale * ps * 0.86, scale * ps);
      m.compose(pos, q, scl);
      cloudInst.setMatrixAt(cIdx++, m);
    }
  }
  cloudInst.instanceMatrix.needsUpdate = true;
  cloudInst.computeBoundingSphere();
  cloudInst.matrixAutoUpdate = false;
  cloudInst.updateMatrix();
  room.add(cloudInst);

  // --- 5. Hanging Blue-and-White Striped Hot-Air Balloon (matching orig-farm.jpg right!) ---
  const bx = 2.8,
    by = 4.55,
    bz = -10.8;
  const balloon = new T.Group();
  const envTex = makeBalloonTexture();
  const envMesh = new T.Mesh(
    new T.SphereGeometry(1.42, 22, 16),
    new T.MeshStandardMaterial({ map: envTex, roughness: 0.62 }),
  );
  envMesh.scale.set(1, 1.12, 1);
  envMesh.castShadow = true;
  const skirt = new T.Mesh(
    new T.CylinderGeometry(0.42, 0.28, 0.32, 14),
    new T.MeshStandardMaterial({ color: 0x242c72, roughness: 0.7 }),
  );
  skirt.position.y = -1.56;
  const basket = new T.Mesh(
    new T.CylinderGeometry(0.42, 0.34, 0.56, 12),
    new T.MeshStandardMaterial({ color: 0x7c502b, roughness: 0.88 }),
  );
  basket.position.y = -2.42;
  // White sandbag ballast weights hanging around the wicker basket rim
  const bagMat = new T.MeshStandardMaterial({ color: 0xeae4d6, roughness: 0.9 });
  const bagGeo = new T.SphereGeometry(0.11, 8, 6);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const bag = new T.Mesh(bagGeo, bagMat);
    bag.scale.set(0.85, 1.35, 0.85);
    bag.position.set(Math.cos(a) * 0.44, -2.52, Math.sin(a) * 0.44);
    balloon.add(bag);
  }
  balloon.add(envMesh, skirt, basket);
  balloon.position.set(bx, by, bz);
  balloon.matrixAutoUpdate = false;
  balloon.updateMatrix();
  room.add(balloon);
  // Suspension wire from ceiling & 4 thin ropes between skirt and basket
  beam([bx, by + 1.55, bz], [bx, h, bz], 0.014, 0x3b3f3d, "metal");
  for (const sx of [-0.28, 0.28]) {
    for (const sz of [-0.28, 0.28]) {
      beam([bx + sx, by - 1.56, bz + sz], [bx + sx * 1.15, by - 2.18, bz + sz * 1.15], 0.012, 0x5c4630);
    }
  }

  // --- 6. Lineup Studio Welcome Sign & Subtle Barn Dirt Threshold ---
  placard(room, "NÔNG TRẠI TRONG NHÀ", -0.6, 1.85, -4.985, 5.2, 0x22685a, 0xfff8e2);
  box(9.4, 0.004, -5.8, 3.8, 0.008, 3.6, 0x9b794a, "concrete_raw");
}
