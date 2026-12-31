import { seeded } from "../../../../logic/levels/seeded";
import { turfHeight } from "../../../../logic/solo/maps/school/turf";
import type { CampusMesh } from "./campus-mesh";

type Random = () => number;
export function grassPlot(m: CampusMesh, rnd: Random, width: number, depth: number, rolling: boolean) {
  const rim = m.weathered("slate");
  const grass = m.surface(
    "school-grass-" + width + "-" + depth,
    256,
    256,
    (ctx) => {
      const rnd = seeded(812093);
      ctx.fillStyle = "#6c8f42";
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 110; i++) {
        const x = rnd() * 256,
          y = rnd() * 256,
          rad = 10 + rnd() * 30;
        const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
        g.addColorStop(0, i % 3 === 0 ? "#4e6e2e36" : i % 3 === 1 ? "#8aa84d30" : "#776b3d22");
        g.addColorStop(1, "#6c8f4200");
        ctx.fillStyle = g;
        ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
      for (let i = 0; i < 2400; i++) {
        ctx.fillStyle = i % 2 ? "#3f5a261e" : "#bdd46a22";
        ctx.fillRect(rnd() * 256, rnd() * 256, 1.8 + rnd() * 2.2, 2 + rnd() * 3);
      }
    },
    true,
    { roughness: 0.93, bumpScale: 0.008 },
  );
  const half = width / 2;
  m.turf(grass, width, depth, rolling);
  for (const s of [-1, 1]) {
    m.box(rim, s * (half - 0.054), 0.063, 0, 0.108, 0.126, depth);
    m.box(rim, 0, 0.063, s * (depth / 2 - 0.054), width - 0.217, 0.126, 0.108);
  }
  for (let i = 0; i < width * depth * 0.32; i++) {
    const x = (rnd() - 0.5) * (width - 0.47),
      z = (rnd() - 0.5) * (depth - 0.47);
    const y = turfHeight(x / width, z / depth, rolling);
    m.grass(x, y - 0.009, z, 0.065 + rnd() * 0.1, i * 2.4, i % 2 ? "#93b755" : "#759e46");
    if (i % 10 === 0) m.petal(i % 3 ? "#b3a04f" : "#c9a44b", x, y + 0.015, z, 0.19, 0.092, 0.028, i * 1.7);
  }
  for (const s of [-1, 1]) m.fallingLeaf(s * (half - 1.95), 4.66 + rnd(), (rnd() - 0.5) * depth * 0.69, "#c5a649");
  const pipe = "#415452",
    brass = "#c89b48",
    ground = turfHeight(0, 0, rolling),
    head = ground + 0.964;
  m.rod(pipe, [0, ground - 0.05, 0], [0, head, 0], 0.039);
  for (const y of [ground + 0.035, ground + 0.69, head - 0.078]) {
    m.rod(brass, [0, y - 0.034, 0], [0, y + 0.048, 0], 0.067);
    m.ring("#7e6036", 0, y + 0.033, 0, 0.067, [0, 1, 0]);
  }
  m.rod("#225961", [0, head - 0.03, 0], [0, head + 0.054, 0], 0.092);
  m.ball(brass, 0, head + 0.054, 0, 0.069, 0.051, 0.069);
  const reach = Math.min(1, (Math.min(width, depth) / 2 - 0.45) / 5.23);
  for (let j = 0; j < 4; j++) m.spray((j * Math.PI) / 2, head, reach);
}

export function blossom(m: CampusMesh, x: number, y: number, z: number, color: string, angle: number) {
  for (let k = 0; k < 4; k++) {
    const a = angle + (k * Math.PI) / 2;
    m.petal(color, x, y, z, 0.125, 0.105, 0.29 + 0.33 * Math.cos(a), a);
    m.petal(k % 2 ? "#498841" : "#66973e", x, y - 0.084, z, 0.145, 0.078, 0.35 + 0.21 * Math.sin(a), a + 0.36);
  }
  m.ball("#ffce6a", x, y + 0.016, z, 0.029, 0.023, 0.029, true);
}

export function flowerStrip(m: CampusMesh, r: Random, w: number, d: number) {
  m.box("#8b6944", 0, 0.012, 0, w, 0.025, d);
  const petal = ["#d12d5e", "#ff8498", "#da4e7a", "#ffb139", "#fff2cb"];
  for (let i = 0; i < w * 3.5; i++) {
    const x = (r() - 0.5) * (w - 0.35),
      z = (r() - 0.5) * (d - 0.34),
      y = 0.26 + r() * 0.22;
    m.rod("#476f39", [x, 0.01, z], [x, y, z], 0.008);
    for (let j = 0; j < 3; j++)
      m.petal(j % 2 ? "#629540" : "#86a740", x, 0.05, z, 0.22 + r() * 0.07, 0.135, r() * 0.73, i + j * 2.094);
    blossom(m, x, y, z, petal[i % 5], i);
  }
}
