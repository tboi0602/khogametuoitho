import * as T from "three";
import {
  giantPenguin,
  penguinPlushies,
  suitePlushies,
  suites,
} from "../../../../../logic/maps/hotel";
import type { Scenery } from "../../scenery";

function makeFuzzyPenguinTexture(bodyHex: string) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = bodyHex;
  g.fillRect(0, 0, 256, 256);
  // Plush fuzzy fleece tuft texture matching orig-hotel.jpg giant fuzzy blue penguin!
  for (let i = 0; i < 900; i++) {
    const x = (i * 137) % 256;
    const y = (i * 199) % 256;
    const r = 3 + (i % 4);
    g.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.16)" : "rgba(10,20,50,0.22)";
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function makePenguinRugTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d")!;
  // Circular royal-blue & white cartoon penguin face rug
  g.fillStyle = "#1f4a96";
  g.beginPath();
  g.arc(128, 128, 122, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#e6be58";
  g.lineWidth = 8;
  g.stroke();
  // Cute white penguin cheek ovals
  g.fillStyle = "#f4f6fa";
  g.beginPath();
  g.ellipse(96, 134, 42, 54, -0.15, 0, Math.PI * 2);
  g.ellipse(160, 134, 42, 54, 0.15, 0, Math.PI * 2);
  g.ellipse(128, 162, 62, 46, 0, 0, Math.PI * 2);
  g.fill();
  // Eyes & bright orange beak
  g.fillStyle = "#18202c";
  g.beginPath();
  g.arc(98, 114, 12, 0, Math.PI * 2);
  g.arc(158, 114, 12, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#ffffff";
  g.beginPath();
  g.arc(94, 110, 4, 0, Math.PI * 2);
  g.arc(154, 110, 4, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#f09b26";
  g.beginPath();
  g.moveTo(106, 138);
  g.lineTo(150, 138);
  g.lineTo(128, 174);
  g.closePath();
  g.fill();
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function buildPenguinMesh(
  bodyMat: T.Material,
  bellyMat: T.Material,
  orangeMat: T.Material,
  eyeWhiteMat: T.Material,
  eyeBlackMat: T.Material,
  sitting: boolean,
) {
  const g = new T.Group();
  // Plump pear-shaped penguin body
  const torso = new T.Mesh(new T.SphereGeometry(0.32, 16, 14), bodyMat);
  torso.scale.set(1.02, 1.28, 0.96);
  torso.position.y = 0.4;
  torso.castShadow = true;
  torso.receiveShadow = true;

  // Big bright white belly patch
  const belly = new T.Mesh(new T.SphereGeometry(0.26, 14, 12), bellyMat);
  belly.scale.set(0.96, 1.18, 0.72);
  belly.position.set(0, 0.36, 0.13);

  // Round head
  const head = new T.Mesh(new T.SphereGeometry(0.21, 14, 12), bodyMat);
  head.position.set(0, 0.82, 0.02);
  head.castShadow = true;

  // Open happy bright-orange beak (upper & lower mandibles!)
  const upperBeak = new T.Mesh(new T.ConeGeometry(0.068, 0.2, 8), orangeMat);
  upperBeak.rotation.x = Math.PI / 2 - 0.16;
  upperBeak.position.set(0, 0.84, 0.25);
  const lowerBeak = new T.Mesh(new T.ConeGeometry(0.055, 0.16, 8), orangeMat);
  lowerBeak.rotation.x = Math.PI / 2 + 0.24;
  lowerBeak.position.set(0, 0.77, 0.23);

  // Expressive outstretched flippers
  for (const s of [-1, 1]) {
    const wing = new T.Mesh(new T.SphereGeometry(0.11, 10, 8), bodyMat);
    wing.scale.set(0.42, 2.25, 0.76);
    wing.position.set(s * 0.34, 0.48, 0.03);
    wing.rotation.z = s * (sitting ? 0.42 : 0.72);
    wing.castShadow = true;
    g.add(wing);

    // Big glossy eyes
    const eyeW = new T.Mesh(new T.SphereGeometry(0.044, 10, 8), eyeWhiteMat);
    eyeW.position.set(s * 0.088, 0.87, 0.17);
    const eyeB = new T.Mesh(new T.SphereGeometry(0.026, 8, 6), eyeBlackMat);
    eyeB.position.set(s * 0.094, 0.872, 0.202);
    g.add(eyeW, eyeB);

    // Orange webbed feet (extended forward when sitting like plushies!)
    const foot = new T.Mesh(new T.SphereGeometry(0.1, 10, 8), orangeMat);
    foot.scale.set(0.95, 0.42, 1.65);
    foot.position.set(s * 0.15, sitting ? 0.08 : 0.05, sitting ? 0.26 : 0.14);
    if (sitting) foot.rotation.x = -0.35;
    g.add(foot);
  }

  g.add(torso, belly, head, upperBeak, lowerBeak);
  return g;
}

/**
 * Hero Penguin Hotel sculpture & plushies matching orig-hotel.jpg:
 * - Giant fuzzy Royal-Blue & White Penguin Statue centerpiece on lobby pedestal
 * - Colorful plump Penguin Plushies (red, blue, green, yellow) on sofas & suite beds
 * - Stacks of colorful cylindrical pillows/towels beside lobby sofas
 * - Round cartoon Penguin Floor Rugs in all 3 guest suites
 */
export function hotelPenguins(room: T.Group, { add }: Scenery) {
  const bellyMat = new T.MeshStandardMaterial({ color: 0xf4f6fa, roughness: 0.9 });
  const orangeMat = new T.MeshStandardMaterial({ color: 0xf2981e, roughness: 0.48 });
  const eyeWhiteMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
  const eyeBlackMat = new T.MeshStandardMaterial({ color: 0x161a22, roughness: 0.15 });

  // --- 1. Giant Fuzzy Royal-Blue Centerpiece Penguin Statue (orig-hotel.jpg hero!) ---
  const fuzzyBlueMat = new T.MeshStandardMaterial({
    map: makeFuzzyPenguinTexture("#2652b8"),
    roughness: 0.94,
    metalness: 0.0,
  });
  const fuzzyBellyMat = new T.MeshStandardMaterial({
    map: makeFuzzyPenguinTexture("#eef2f8"),
    roughness: 0.96,
    metalness: 0.0,
  });
  const hero = buildPenguinMesh(
    fuzzyBlueMat,
    fuzzyBellyMat,
    orangeMat,
    eyeWhiteMat,
    eyeBlackMat,
    false,
  );
  hero.position.set(giantPenguin.x, giantPenguin.pedestalH, giantPenguin.z);
  hero.scale.setScalar(3.45);
  hero.matrixAutoUpdate = false;
  hero.updateMatrix();
  room.add(hero);

  // --- 2. Plump Colorful Penguin Plushies on Sofas, Mezzanine & Beds ---
  const plushMats = new Map<number, T.MeshStandardMaterial>();
  const getPlushMat = (hex: number) => {
    let m = plushMats.get(hex);
    if (!m) {
      m = new T.MeshStandardMaterial({ color: hex, roughness: 0.82 });
      plushMats.set(hex, m);
    }
    return m;
  };
  for (const [x, z, y, yaw, colorHex, scale] of [...penguinPlushies, ...suitePlushies]) {
    const plush = buildPenguinMesh(
      getPlushMat(colorHex),
      bellyMat,
      orangeMat,
      eyeWhiteMat,
      eyeBlackMat,
      y > 0.1,
    );
    plush.position.set(x, y, z);
    plush.rotation.y = yaw;
    plush.scale.setScalar(scale * 0.84);
    plush.matrixAutoUpdate = false;
    plush.updateMatrix();
    room.add(plush);
  }

  // --- 3. Colorful Stacked Cylinder Pillows / Towels Beside Lobby Sofas (orig-hotel.jpg!) ---
  const stackPositions: Array<[number, number]> = [
    [-5.55, -1.65],
    [5.55, -1.65],
    [-12.2, -4.8],
  ];
  for (const [sx, sz] of stackPositions) {
    add(new T.CylinderGeometry(0.16, 0.16, 0.44, 12), sx - 0.18, 0.22, sz, 0x2456c4, "fabric");
    add(new T.CylinderGeometry(0.16, 0.16, 0.52, 12), sx + 0.14, 0.26, sz + 0.12, 0xc82a32, "fabric");
    add(new T.CylinderGeometry(0.15, 0.15, 0.48, 12), sx - 0.02, 0.24, sz - 0.18, 0xeec026, "fabric");
  }

  // --- 4. Round Cartoon Penguin Floor Rugs Inside the 3 Guest Suites ---
  const rugTex = makePenguinRugTexture();
  const rugMat = new T.MeshStandardMaterial({
    map: rugTex,
    roughness: 0.92,
  });
  const rugGeo = new T.CircleGeometry(1.48, 28);
  for (const cx of suites) {
    const rug = new T.Mesh(rugGeo, rugMat);
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(cx + 0.8, 0.008, 8.6);
    rug.receiveShadow = true;
    rug.matrixAutoUpdate = false;
    rug.updateMatrix();
    room.add(rug);
  }
}
