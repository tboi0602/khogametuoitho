import { sportsGround } from "./court-ground";
import { gateway } from "./gateway";
import { grounds, gardenCenter, shelter, shelterPosts } from "../../../../logic/solo/maps/school/plan";
import { seeded } from "../../../../logic/levels/seeded";
import type { CampusMesh } from "./campus-mesh";

function shadedPassage(m: CampusMesh) {
  m.at(shelter);
  const steel = "#415e5f",
    zinc = "#8ea9a3",
    pitch = 0.17;
  for (const { x, z } of shelterPosts) {
    m.box(m.weathered("slate"), x, 0.18, z, 0.31, 0.36, 0.31);
    m.rod(steel, [x, 2.23, z], [x, 2.94, z - Math.sign(z) * 0.78], 0.041);
    if (z < 0) continue;
    m.box(steel, x, 2.95, 0, 0.12, 0.13, 2 * z);
    m.rod(steel, [x, 2.95, 0], [x, 3.59, 0], 0.05);
    for (const s of [-1, 1]) {
      m.rod(steel, [x, 3.56, 0], [x, 2.97, s * 3.48], 0.065);
      m.rod(steel, [x, 2.95, 0], [x, 3.28, s * 1.56], 0.035);
    }
  }
  for (const s of [-1, 1]) {
    m.box("#628881", 0, 3.35, s * 1.79, 9.45, 0.064, 3.63, s * pitch);
    for (let i = -24; i <= 24; i++) m.box(zinc, i * 0.195, 3.392, s * 1.79, 0.046, 0.038, 3.63, s * pitch);
    for (const z of [0.74, 2.08, 3.42]) m.box(steel, 0, 3.56 - z * Math.tan(pitch), s * z, 9.43, 0.096, 0.096);
    m.box("#4f736e", 0, 3.008, s * 3.58, 9.55, 0.144, 0.106);
  }
  m.box(zinc, 0, 3.685, 0, 9.6, 0.1, 0.19);
  m.at();
}

export function courtyard(m: CampusMesh) {
  const r = seeded(380);
  // Natural pastoral countryside ground surrounding the school fence (replaces flat green slab)
  const surround = m.surface(
    "campus-surround",
    512,
    512,
    (c) => {
      c.fillStyle = "#6c8a47";
      c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 420; i++) {
        const x = r() * 512,
          y = r() * 512,
          rad = 18 + r() * 74;
        const g = c.createRadialGradient(x, y, 0, x, y, rad);
        g.addColorStop(0, ["#57733a44", "#849c5238", "#7d774830", "#4d673540"][i % 4]);
        g.addColorStop(1, "#6c8a4700");
        c.fillStyle = g;
        c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
      for (let i = 0; i < 2400; i++) {
        c.fillStyle = i % 2 ? "#3f552818" : "#b8c77118";
        c.fillRect(r() * 512, r() * 512, 3 + r() * 5, 3 + r() * 4);
      }
    },
    true,
    { roughness: 0.96, bumpScale: 0.008 },
  );
  const cx = (grounds.west + grounds.east) / 2;
  const cz = (grounds.north + grounds.south) / 2;
  m.face(surround, cx, -0.025, cz, 560, 560, 0, -Math.PI / 2);

  // Sun-aged Vietnamese schoolyard cement slabs (clean low-noise mineral surface + 8x AF stays razor-sharp at distance)
  const paving = m.surface(
    "paving",
    512,
    512,
    (c) => {
      const slabTones = ["#d9c29e", "#d4bc96", "#dec9a7", "#d1b993"];
      for (let sx = 0; sx < 4; sx++) {
        for (let sy = 0; sy < 4; sy++) {
          c.fillStyle = slabTones[(sx * 3 + sy * 5) % slabTones.length];
          c.fillRect(sx * 128, sy * 128, 128, 128);
        }
      }
      for (let i = 0; i < 90; i++) {
        const x = r() * 512,
          y = r() * 512,
          rad = 18 + r() * 52;
        const g = c.createRadialGradient(x, y, 0, x, y, rad);
        g.addColorStop(0, i % 3 === 0 ? "#846a4916" : i % 3 === 1 ? "#f7ebd01e" : "#6b794a10");
        g.addColorStop(1, "#d9c29e00");
        c.fillStyle = g;
        c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
      for (let i = 0; i < 2200; i++) {
        c.fillStyle = i % 3 === 0 ? "#7a5b3e10" : i % 3 === 1 ? "#fff8dc14" : "#5e503f0e";
        c.fillRect(r() * 512, r() * 512, 2 + r() * 3, 2 + r() * 3);
      }
      for (let i = 0; i < 14; i++) {
        let x = r() * 512,
          y = r() * 512;
        c.strokeStyle = i % 3 ? "#6c5d4a30" : "#8b72503e";
        c.lineWidth = 0.8 + r() * 0.5;
        c.beginPath();
        c.moveTo(x, y);
        for (let j = 0; j < 12; j++) {
          x += r() * 6 - 2.5;
          y += r() * 5.5;
          c.lineTo(x, y);
        }
        c.stroke();
      }
      c.lineWidth = 2.4;
      c.strokeStyle = "#7c674c44";
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) c.strokeRect(i * 128, j * 128, 128, 128);
      c.lineWidth = 1.2;
      c.strokeStyle = "#5f523e58";
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) c.strokeRect(i * 128 + 1, j * 128 + 1, 126, 126);
    },
    true,
    { roughness: 0.9, bumpScale: 0.01 },
  );
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 16; j++) m.face(paving, -39 + i * 10, 0.003, -108 + j * 10, 10, 10, 0, -Math.PI / 2);

  sportsGround(m);
  for (let i = 0; i < 360; i++) {
    const x = -39 - r() * 43,
      z = 43 - r() * 138;
    m.ball(i % 2 ? "#c5a274" : "#dec18e", x, 0.006, z, 0.03 + r() * 0.14, 0.004, 0.08, true);
  }
  m.box("#759648", gardenCenter.x, 0.009, grounds.north + 2, 54, 0.013, 4);
  // Full 45m slate stone footpath running all the way through the rear vegetable & medicinal herb garden!
  for (let i = -22; i <= 22; i++)
    m.box(m.weathered("slate"), gardenCenter.x + i, 0.009, gardenCenter.z, 0.989, 0.034, 1.33);
  m.box("#6f9042", 0, 0.009, 41.8, 69, 0.014, 4);
  shadedPassage(m);
  gateway(m);

  // Sculpted two-layer natural rolling countryside hills & distant treelines centered on the true campus midpoint
  // so every hill foot stays well outside all 4 perimeter fences and the outer front gate apron.
  const nearHillColors = ["#6c8f64", "#5f845d", "#78986b", "#638864"];
  const farHillColors = ["#7da39b", "#719896", "#87aca4", "#6b8f8c"];
  for (let i = 0; i < 38; i++) {
    const a = (i * Math.PI * 2) / 38 + (r() - 0.5) * 0.12;
    const d = 166 + r() * 30;
    m.ridge(
      nearHillColors[i % nearHillColors.length],
      cx + Math.cos(a) * d,
      -1.2,
      cz + Math.sin(a) * d,
      24 + r() * 20,
      10 + r() * 13,
      20 + r() * 18,
      i % 2,
      r() * Math.PI * 2,
    );
  }
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI * 2) / 32 + 0.08 + (r() - 0.5) * 0.1;
    const d = 216 + r() * 40;
    m.ridge(
      farHillColors[i % farHillColors.length],
      cx + Math.cos(a) * d,
      -2,
      cz + Math.sin(a) * d,
      38 + r() * 26,
      18 + r() * 24,
      34 + r() * 24,
      (i + 1) % 2,
      r() * Math.PI * 2,
    );
  }
  m.flush();
}
