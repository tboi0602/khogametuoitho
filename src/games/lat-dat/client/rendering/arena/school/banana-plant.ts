import { seeded } from "../../../../logic/levels/seeded";
import { surfaceGrid } from "./parametric-surface";
import type { CampusMesh } from "./campus-mesh";

// Fronds unfurl along a raised central rib and naturally split along secondary veins.
export function bananaBlade(variant: number) {
  // 4x14 grid = 112 tris vs 960 tris (8.5x faster GPU draw across ~25 banana plants while keeping arching torn fronds!)
  const n = 14;
  return surfaceGrid(4, n, (u, v, _i, j) => {
    const s = u * 2 - 1,
      t = Math.abs(s),
      wave = variant * 2 + v * 11;
    const torn = j > 3 && j < 13 && (j + variant * 2 + (s > 0 ? 1 : 0)) % (3 + variant) === 0;
    const width = 0.011 + 0.47 * Math.sin(Math.PI * v ** 1.41) ** 0.54;
    const fold = 1 - (torn ? (0.36 + 0.28 * Math.cos(j)) * t * t : 0);
    const z = s * width * fold;
    const y = (1.25 + 0.08 * variant) * v - (1.43 + 0.16 * variant) * v * v;
    return [
      v + 0.049 * t * width,
      y - 0.24 * z * z + 0.032 * z * Math.cos(wave * 3) + 0.076 * z * Math.sin(wave) - 0.014 * t,
      z + v * v * 0.081 * Math.sin(wave * 0.61),
      v,
      u,
    ];
  });
}

export function leafVeins(c: CanvasRenderingContext2D) {
  const r = seeded(198276);
  const g = c.createLinearGradient(0, 0, 0, 256);
  for (const [i, color] of ["#e1e7ae", "#f9ffdd", "#bac58b", "#c8da9c", "#eff6c8", "#d9ebaf"].entries())
    g.addColorStop(i / 5, color);
  c.fillStyle = g;
  c.fillRect(0, 0, 1024, 256);
  for (const s of [-1, 1])
    for (let i = -11; i < 142; i++) {
      const x = i * 7.5,
        edge = 128 + s * 132;
      c.beginPath();
      c.moveTo(x, 128);
      c.quadraticCurveTo(x + 25, 128 + 90 * s, x + 39 + r() * 8, edge);
      c.strokeStyle = i % 2 ? "#f9ffcd77" : "#63773848";
      c.lineWidth = 1 + r() * 2;
      c.stroke();
      if (i > 31 && r() < 0.053) {
        c.globalCompositeOperation = "destination-out";
        c.beginPath();
        c.moveTo(x + 36, edge);
        c.lineTo(x + 12, 128 + s * (30 + r() * 49));
        c.lineTo(x + 42, edge);
        c.fill();
        c.globalCompositeOperation = "source-over";
      }
    }
  c.fillStyle = "#fffacc";
  c.beginPath();
  c.moveTo(0, 121);
  c.lineTo(1024, 128);
  c.lineTo(0, 135);
  c.fill();
}

export function bananaPlant(m: CampusMesh, r: () => number, height: number) {
  const h = height * (0.54 + r() * 0.117),
    size = height / 3.7;
  m.contact(0, 0.018, 0, 2.14 * size, 2.14 * size);
  const stem = ["#708733", "#a59b54", "#99904e", "#a7ba52", "#849747"];
  m.rod("#98a547", [0, 0, 0], [0, h, 0], 0.103 * size);
  for (let j = 0; j < 6; j++) {
    const a = j * 2.4,
      dx = size * Math.cos(a),
      dz = size * Math.sin(a);
    m.rod(stem[j % 5], [0.106 * dx, 0, 0.106 * dz], [0.063 * dx, h * (0.47 + 0.5 * r()), 0.063 * dz], 0.041 * size);
  }
  const start = r() * 6.28;
  for (let j = 0; j < 8; j++) {
    const tilt = -0.42 + (1.55 * j) / 7 + 0.12 * r();
    m.bananaLeaf(
      h - size * (0.42 - j * 0.055),
      size * (1.46 + 0.61 * r()),
      tilt,
      j * 2.4 + start,
      ["#558837", "#588536", "#518644", "#63a343", "#79b53d", "#89b948"][j % 6],
    );
  }
  m.bananaLeaf(h, 1.38 * size, 1.35, start, "#b1cf52");
}
