import * as T from "three";
import {
  bridges,
  canal,
  canalEnd,
  greenPipes,
  neonLamps,
  pipeBundles,
  sewerSize,
} from "../../../../../logic/maps/sewer";
import type { Scenery } from "../../scenery";

function makeMudWaterTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = "#5c492f";
  g.fillRect(0, 0, 512, 512);
  // Swirling organic muddy sewage patches & glossy silt streaks (matching orig-sewer.jpg!)
  for (let i = 0; i < 95; i++) {
    const x = (i * 173) % 512;
    const y = (i * 251) % 512;
    const rx = 18 + (i % 6) * 12;
    const ry = 10 + (i % 4) * 8;
    g.fillStyle =
      i % 3 === 0
        ? "rgba(128, 104, 68, 0.36)"
        : i % 3 === 1
          ? "rgba(52, 40, 24, 0.42)"
          : "rgba(96, 84, 52, 0.28)";
    g.beginPath();
    g.ellipse(x, y, rx, ry, ((i % 7) - 3) * 0.25, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(9, 2);
  return tex;
}

function makeSteelGrateTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#22262c";
  g.fillRect(0, 0, 256, 256);
  // Expanded diamond steel-mesh walkway pattern (orig-sewer.jpg bottom-left!)
  g.strokeStyle = "#8d98a4";
  g.lineWidth = 4;
  const step = 32;
  for (let i = -256; i < 512; i += step) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i + 256, 256);
    g.moveTo(i + 256, 0);
    g.lineTo(i, 256);
    g.stroke();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(14, 1.4);
  return tex;
}

/**
 * Heavy structural underground architecture of Sewer:
 * - Wet reflective muddy-brown sewage canal with kerbs & silt sheen
 * - True semicircular vaulted brick archways spanning canal & tunnel junctions
 * - Giant sweeping curved rusty-brown sewer pipes plunging into the canal
 * - Corrugated rib rings on giant green vertical pipes & teal-strapped steel pipe bundles
 * - Expanded steel-mesh catwalk overlay & glowing NEON-PURPLE floor lamps on "Cầu bảo trì"
 */
export function sewerArchitecture(room: T.Group, { add, box, beam, glow }: Scenery) {
  const { left, right, front, back, height: h } = sewerSize;

  // --- 1. Wet Reflective Muddy-Brown Sewage Canal Water (orig-sewer.jpg top-left!) ---
  const mudTex = makeMudWaterTexture();
  const mudWater = new T.Mesh(
    new T.PlaneGeometry(right - left, canal.width),
    new T.MeshStandardMaterial({
      map: mudTex,
      color: 0xffffff,
      roughness: 0.14,
      metalness: 0.14,
    }),
  );
  mudWater.rotation.x = -Math.PI / 2;
  mudWater.position.set(0, 0.022, canal.z);
  mudWater.receiveShadow = true;
  mudWater.matrixAutoUpdate = false;
  mudWater.updateMatrix();
  room.add(mudWater);

  // Raised wet concrete canal ledges / kerbs flanking north & south edges
  for (const s of [-1, 1]) {
    box(
      0,
      0.04,
      canal.z + s * (canal.width / 2 + 0.14),
      right - left,
      0.08,
      0.28,
      0x74776e,
      "concrete_raw",
    );
  }

  // --- 2. True Semicircular Vaulted Brick Archways ---
  // Main canal vault ribs springing between brick pilasters
  const span = (canalEnd - 2.6) / 2;
  const rise = 0.44;
  for (const x of [-14, -8, -2, 4, 10, 16]) {
    const rib = new T.TorusGeometry(span, 0.3, 8, 36, Math.PI)
      .rotateY(Math.PI / 2)
      .scale(1, rise, 1);
    add(rib, x, h - span * rise, (canalEnd + 2.6) / 2, 0xffffff, "sewer_brick");
  }
  // Semicircular arched brick frames over every bridge portal & tunnel passage
  for (const bx of bridges) {
    for (const z of [2.6, canalEnd]) {
      const arch = new T.TorusGeometry(1.75, 0.22, 8, 24, Math.PI);
      add(arch, bx, 3.25, z, 0xffffff, "sewer_brick");
    }
  }
  // North tunnel overhead brick vault ribs
  for (const x of [-11, -3, 5, 13]) {
    const rib = new T.TorusGeometry(4.6, 0.26, 8, 28, Math.PI)
      .rotateY(Math.PI / 2)
      .scale(1, 0.36, 1);
    add(rib, x, h - 4.6 * 0.36, -10.0, 0xffffff, "sewer_brick");
  }

  // --- 3. Giant Curved Rusty-Brown Overhead Sewer Pipes Plunging Into the Canal ---
  const pipeMat = new T.MeshStandardMaterial({
    color: 0x62432e,
    roughness: 0.62,
    metalness: 0.45,
  });
  const curvedSpecs: Array<Array<[number, number, number]>> = [
    // Sweeping elbow from south wall down into muddy canal (exact orig-sewer.jpg silhouette!)
    [
      [-5.6, 5.2, 12.8],
      [-5.6, 4.4, 10.2],
      [-5.6, 1.5, 9.6],
      [-5.6, 0.1, 8.6],
    ],
    [
      [6.4, 5.4, 2.8],
      [6.4, 4.2, 5.2],
      [6.4, 1.3, 6.2],
      [6.4, 0.1, 7.2],
    ],
    // Arching north tunnel pipe elbow
    [
      [-1.5, 5.6, -14.6],
      [-1.5, 4.2, -11.5],
      [1.2, 2.2, -10.8],
      [1.2, 0.0, -10.8],
    ],
  ];
  for (const pts of curvedSpecs) {
    const curve = new T.CatmullRomCurve3(pts.map(([x, y, z]) => new T.Vector3(x, y, z)));
    const tube = new T.Mesh(new T.TubeGeometry(curve, 22, 0.56, 12, false), pipeMat);
    tube.castShadow = true;
    tube.receiveShadow = true;
    tube.matrixAutoUpdate = false;
    tube.updateMatrix();
    room.add(tube);
  }

  // Corrugated horizontal ribs on giant green vertical pipes (orig-sewer.jpg top-left!)
  for (const [gx, gz, gr] of greenPipes) {
    for (let y = 0.4; y < h; y += 0.38) {
      add(
        new T.TorusGeometry(gr + 0.04, 0.032, 6, 20).rotateX(Math.PI / 2),
        gx,
        y,
        gz,
        0x1d682d,
        "metal",
      );
    }
  }

  // Overhead utility pipes running along the ceiling
  for (const [z, r, col] of [
    [-11.2, 0.18, 0x3c6b4e],
    [-1.4, 0.15, 0x7a4b2c],
    [10.8, 0.2, 0x3c6b4e],
  ] as const) {
    beam([left, h - 0.38, z], [right, h - 0.38, z], r, col, "metal");
  }
  for (const x of [-12, 0, 12]) {
    beam([x, h - 0.26, front], [x, h - 0.26, back], 0.1, 0x5c6460, "metal");
  }

  // --- 4. Teal-Strapped Bundles of Grey Steel Pipes (orig-sewer.jpg bottom-right!) ---
  for (const [bx, bz, by] of pipeBundles) {
    // 4×2 stacked dark grey steel tubes running along Z
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 4; col++) {
        const px = bx - 0.54 + col * 0.36;
        const py = by + 0.2 + row * 0.38;
        beam([px, py, bz - 1.55], [px, py, bz + 1.55], 0.16, 0x454d52, "metal");
      }
    }
    // Iconic bright teal/cyan binding straps wrapped cleanly around the pipe bundle!
    for (const dz of [-0.6, 0.6]) {
      box(bx, by + 0.44, bz + dz, 1.66, 0.9, 0.18, 0x38c2be, "fabric");
    }
  }

  // --- 5. Steel-Mesh Grate Surface & Glowing NEON-PURPLE Floor Lamps ("Cầu bảo trì"!) ---
  const grateMesh = new T.Mesh(
    new T.PlaneGeometry(30.8, 2.45),
    new T.MeshStandardMaterial({
      map: makeSteelGrateTexture(),
      roughness: 0.42,
      metalness: 0.68,
    }),
  );
  grateMesh.rotation.x = -Math.PI / 2;
  grateMesh.position.set(0, 3.606, 17.5);
  grateMesh.receiveShadow = true;
  grateMesh.matrixAutoUpdate = false;
  grateMesh.updateMatrix();
  room.add(grateMesh);

  // Glowing NEON-PURPLE / MAGENTA shaded floor lamps casting iconic purple glow!
  const shadeMat = new T.MeshStandardMaterial({
    color: 0xe85cff,
    emissive: 0xd020ff,
    emissiveIntensity: 2.35,
    roughness: 0.35,
    side: T.DoubleSide,
  });
  for (const [lx, lz, ly] of neonLamps) {
    add(new T.CylinderGeometry(0.18, 0.22, 0.06, 12), lx, ly + 0.03, lz, 0x1e1d24, "metal");
    beam([lx, ly + 0.06, lz], [lx, ly + 1.55, lz], 0.025, 0x22202a, "metal");
    const shade = new T.Mesh(new T.CylinderGeometry(0.22, 0.38, 0.48, 16, 1, true), shadeMat);
    shade.position.set(lx, ly + 1.62, lz);
    shade.matrixAutoUpdate = false;
    shade.updateMatrix();
    room.add(shade);
    glow([lx, ly + 1.58, lz], 0.12, 0xf8b8ff, 0xe038ff);
  }

  // Hanging caged warm-amber industrial sewer bulbs
  for (const [x, z] of [
    [-11, 7.8],
    [0, 7.8],
    [12, 7.8],
    [-12, -1.6],
    [0, -1.6],
    [12, -1.6],
    [-6, -10.5],
    [6, -10.5],
  ]) {
    beam([x, h, z], [x, h - 0.72, z], 0.016, 0x282b2e, "metal");
    glow([x, h - 0.84, z], 0.13, 0xfff0c8, 0xffc66e);
  }
}
