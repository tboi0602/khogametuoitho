import { fbm, ridges, seeded, streaks } from "./noise";
import { layer, mask, pixels, shade, tint, type Layer } from "./layer";
import { brick, concrete, marble, tiles } from "./stone";
import { planks } from "./timber";
import { metal } from "./sheet";

const ramp = (a: number, b: number, v: number) =>
  Math.max(0, Math.min(1, (v - a) / (b - a)));

/**
 * Rich Baroque flocked damask wallpaper with ornate acanthus medallion,
 * vertical satin sheen variation, subtle wall-seam joints and optional wear.
 */
export function baroqueDamask(
  size: number,
  bgRgb: [number, number, number],
  fgRgb: [number, number, number],
  wear = 0,
  seed = 131,
): Layer {
  const s = layer(size, 0.78, 2.6);
  const motif = mask(size, (c) => {
    const u = size / 2;
    const drawMedallion = (cx: number, cy: number) => {
      c.save();
      c.translate(cx, cy);
      // Outer ornate ogee diamond petals
      c.beginPath();
      c.moveTo(0, -u * 0.46);
      c.bezierCurveTo(u * 0.34, -u * 0.34, u * 0.34, u * 0.34, 0, u * 0.46);
      c.bezierCurveTo(-u * 0.34, u * 0.34, -u * 0.34, -u * 0.34, 0, -u * 0.46);
      c.fill();
      // Cutout inner ring
      c.globalCompositeOperation = "destination-out";
      c.beginPath();
      c.ellipse(0, 0, u * 0.16, u * 0.24, 0, 0, Math.PI * 2);
      c.fill();
      // Central fleur-de-lis bud
      c.globalCompositeOperation = "source-over";
      c.beginPath();
      c.moveTo(0, -u * 0.19);
      c.bezierCurveTo(u * 0.11, -u * 0.08, u * 0.1, u * 0.12, 0, u * 0.19);
      c.bezierCurveTo(-u * 0.1, u * 0.12, -u * 0.11, -u * 0.08, 0, -u * 0.19);
      c.fill();
      // Flanking curled acanthus leaves
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          c.beginPath();
          c.ellipse(
            sx * u * 0.28,
            sy * u * 0.22,
            u * 0.11,
            u * 0.048,
            sx * sy * 0.65,
            0,
            Math.PI * 2,
          );
          c.fill();
          c.beginPath();
          c.arc(sx * u * 0.37, sy * u * 0.08, u * 0.04, 0, Math.PI * 2);
          c.fill();
        }
        // Horizontal crown scrolls
        c.beginPath();
        c.ellipse(sx * u * 0.44, 0, u * 0.07, u * 0.03, 0, 0, Math.PI * 2);
        c.fill();
      }
      // Top & bottom finials
      for (const sy of [-1, 1]) {
        c.beginPath();
        c.arc(0, sy * u * 0.49, u * 0.036, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    };
    for (const [gx, gy] of [
      [0.5, 0.5],
      [1.5, 0.5],
      [0, 1.5],
      [1, 1.5],
      [2, 1.5],
      [0, -0.5],
      [1, -0.5],
      [2, -0.5],
    ])
      drawMedallion(gx * u, gy * u);
  });
  const weave = fbm(size, 128, 2, seed);
  const grime = fbm(size, 4, 4, seed + 1);
  const peel = wear > 0 ? fbm(size, 16, 4, seed + 2) : null;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const m = motif[i];
      const mod = 0.88 + grime[i] * 0.2 + (weave[i] - 0.5) * 0.08;
      let r = (bgRgb[0] * (1 - m) + fgRgb[0] * m) * mod;
      let g = (bgRgb[1] * (1 - m) + fgRgb[1] * m) * mod;
      let b = (bgRgb[2] * (1 - m) + fgRgb[2] * m) * mod;
      s.height[i] = 0.45 + m * 0.16 + (weave[i] - 0.5) * 0.06;
      s.rough[i] = 0.86 - m * 0.34;
      // Subtle paper wear flecks (characteristic of the Blue Parlor)
      if (peel && peel[i] > 1 - wear) {
        const k = ramp(1 - wear, 1 - wear + 0.04, peel[i]);
        r = r * (1 - k) + 0.82 * k;
        g = g * (1 - k) + 0.81 * k;
        b = b * (1 - k) + 0.76 * k;
        s.height[i] -= k * 0.12;
        s.rough[i] = Math.min(1, s.rough[i] + k * 0.25);
      }
      if (x % Math.round(size / 2) < 2) {
        r *= 0.84;
        g *= 0.84;
        b *= 0.84;
        s.height[i] -= 0.12;
      }
      s.albedo[i * 3] = Math.min(1, r);
      s.albedo[i * 3 + 1] = Math.min(1, g);
      s.albedo[i * 3 + 2] = Math.min(1, b);
    }
  }
  return s;
}

/** Framed dark mahogany wall paneling for the Grand Banquet Hall. */
export function mahoganyPanel(size: number): Layer {
  const s = planks(size, 10);
  const frame = mask(size, (c) => {
    const pad = size * 0.11;
    const mid = size * 0.5;
    c.lineWidth = size * 0.045;
    c.strokeRect(pad, pad, mid - pad * 1.4, size - pad * 2);
    c.strokeRect(mid + pad * 0.4, pad, mid - pad * 1.4, size - pad * 2);
  });
  const bevel = mask(size, (c) => {
    const pad = size * 0.16;
    const mid = size * 0.5;
    c.lineWidth = size * 0.016;
    c.strokeRect(pad, pad, mid - pad * 1.65, size - pad * 2);
    c.strokeRect(mid + pad * 0.65, pad, mid - pad * 1.65, size - pad * 2);
  });
  for (let i = 0; i < size * size; i++) {
    tint(s, i, 0.34, 0.18, 0.11);
    if (frame[i] > 0.2) {
      s.height[i] += frame[i] * 0.24;
      shade(s, i, 1 + frame[i] * 0.16);
      s.rough[i] = Math.max(0.28, s.rough[i] - 0.14);
    }
    if (bevel[i] > 0.2) {
      s.height[i] -= bevel[i] * 0.14;
      shade(s, i, 0.72);
    }
  }
  return s;
}

/** Herringbone parquet hardwood floor for the Blue Parlor. */
export function parquet(size: number): Layer {
  const s = layer(size, 0.42, 2.8);
  const grain = streaks(size, 2, 96, 3, 141);
  const rand = seeded(142);
  const cols = 8;
  const step = size / cols;
  const tones = Array.from({ length: cols * cols * 4 }, () => 0.78 + rand() * 0.28);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const gx = Math.floor(x / step);
      const gy = Math.floor(y / step);
      const lx = x - gx * step;
      const ly = y - gy * step;
      const horiz = (gx + gy) % 2 === 0;
      const board = horiz ? Math.floor((ly / step) * 4) : Math.floor((lx / step) * 4);
      const pos = horiz ? (ly / step) * 4 - board : (lx / step) * 4 - board;
      const seam =
        lx < 1.5 ||
        ly < 1.5 ||
        pos < 0.06 ||
        pos > 0.94;
      const idx = (gy * cols + gx) * 4 + (board % 4);
      const tone = tones[idx % tones.length];
      if (seam) {
        s.height[i] = 0.2;
        s.albedo[i * 3] = 0.18;
        s.albedo[i * 3 + 1] = 0.11;
        s.albedo[i * 3 + 2] = 0.07;
        s.rough[i] = 0.9;
        continue;
      }
      const f = 0.9 + (grain[i] - 0.5) * 0.14;
      s.albedo[i * 3] = 0.46 * tone * f;
      s.albedo[i * 3 + 1] = 0.29 * tone * f;
      s.albedo[i * 3 + 2] = 0.17 * tone * f;
      s.height[i] = 0.52 + (grain[i] - 0.5) * 0.08;
      s.rough[i] = 0.34 + grain[i] * 0.14;
    }
  }
  return s;
}

/** Warm cream marble slabs with small dark diamond accents at tile corners. */
export function marbleDot(size: number): Layer {
  const s = marble(size);
  const per = 2;
  const step = size / per;
  const dotR = step * 0.11;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const rx = ((x + step / 2) % step) - step / 2;
      const ry = ((y + step / 2) % step) - step / 2;
      const manhattan = Math.abs(rx) + Math.abs(ry);
      if (manhattan < dotR) {
        const edge = ramp(dotR - 3, dotR, manhattan);
        s.albedo[i * 3] = 0.13 + edge * 0.12;
        s.albedo[i * 3 + 1] = 0.13 + edge * 0.12;
        s.albedo[i * 3 + 2] = 0.14 + edge * 0.12;
        s.rough[i] = 0.22;
        s.height[i] = 0.46;
      } else {
        tint(s, i, 0.92, 0.88, 0.78);
      }
    }
  }
  return s;
}

/** Glossy emerald-green restroom ceramic wall tiles. */
export function tileEmerald(size: number): Layer {
  const s = tiles(size, 6, false);
  const vary = fbm(size, 8, 3, 151);
  for (let i = 0; i < size * size; i++) {
    if (s.rough[i] > 0.8) {
      // Dark grout
      tint(s, i, 0.22, 0.32, 0.28);
      continue;
    }
    const v = 0.8 + vary[i] * 0.36;
    tint(s, i, 0.07 * v, 0.56 * v, 0.42 * v);
    s.rough[i] = Math.min(0.24, s.rough[i] * 0.75);
  }
  return s;
}

/** Embossed cool-grey square kitchen tiles (concentric molded square motif). */
export function tileKitchen(size: number): Layer {
  const s = tiles(size, 4, false);
  const step = size / 4;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const lx = (x % step) / step - 0.5;
      const ly = (y % step) / step - 0.5;
      const ring = Math.max(Math.abs(lx), Math.abs(ly));
      if (Math.abs(ring - 0.3) < 0.045 || Math.abs(ring - 0.16) < 0.035) {
        s.height[i] += 0.14;
        shade(s, i, 0.92);
      }
      tint(s, i, 0.72, 0.76, 0.77);
    }
  }
  return s;
}

/** Teal-blue hexagonal mosaic floor tile for the Industrial Kitchen. */
export function hexBlue(size: number): Layer {
  const s = layer(size, 0.26, 3.2);
  const rand = seeded(161);
  const rgb = pixels(size, (c) => {
    c.fillStyle = "rgb(200,210,215)";
    c.fillRect(0, 0, size, size);
    const r = size / 16;
    const dx = r * 1.5;
    const dy = r * Math.sqrt(3);
    for (let col = -1; col <= Math.ceil(size / dx) + 1; col++) {
      for (let row = -1; row <= Math.ceil(size / dy) + 1; row++) {
        const cx = col * dx;
        const cy = row * dy + (col % 2 ? dy / 2 : 0);
        const v = 0.78 + rand() * 0.3;
        c.fillStyle = `rgb(${Math.round(28 * v)},${Math.round(115 * v)},${Math.round(145 * v)})`;
        c.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          const px = cx + Math.cos(a) * (r * 0.88);
          const py = cy + Math.sin(a) * (r * 0.88);
          if (k === 0) c.moveTo(px, py);
          else c.lineTo(px, py);
        }
        c.closePath();
        c.fill();
      }
    }
  });
  for (let i = 0; i < size * size; i++) {
    const r = rgb[i * 4] / 255;
    const g = rgb[i * 4 + 1] / 255;
    const b = rgb[i * 4 + 2] / 255;
    const grout = r > 0.65 && g > 0.65;
    s.albedo[i * 3] = r;
    s.albedo[i * 3 + 1] = g;
    s.albedo[i * 3 + 2] = b;
    s.height[i] = grout ? 0.2 : 0.62;
    s.rough[i] = grout ? 0.9 : 0.22;
  }
  return s;
}

/** Aged, soot-stained dark red warehouse brick. */
export function brickAged(size: number): Layer {
  const s = brick(size);
  const soot = fbm(size, 4, 5, 171);
  for (let i = 0; i < size * size; i++) {
    const isMortar = s.height[i] < 0.25;
    if (isMortar) {
      tint(s, i, 0.42, 0.39, 0.36);
    } else {
      const dark = 0.68 + soot[i] * 0.42;
      tint(s, i, 0.56 * dark, 0.24 * dark, 0.17 * dark);
    }
  }
  return s;
}

/** Coffered white ceiling with dark wooden cross-beams. */
export function ceilingCoffer(size: number): Layer {
  const s = layer(size, 0.78, 3);
  const plasterNoise = fbm(size, 32, 3, 181);
  const woodGrain = ridges(fbm(size, 12, 3, 182), 0.18);
  const beamW = size * 0.095;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const inBeam =
        x < beamW || x > size - beamW || y < beamW || y > size - beamW;
      if (inBeam) {
        const k = 0.84 + woodGrain[i] * 0.2;
        s.albedo[i * 3] = 0.28 * k;
        s.albedo[i * 3 + 1] = 0.15 * k;
        s.albedo[i * 3 + 2] = 0.09 * k;
        s.height[i] = 0.85;
        s.rough[i] = 0.55;
      } else {
        const k = 0.9 + (plasterNoise[i] - 0.5) * 0.08;
        s.albedo[i * 3] = 0.94 * k;
        s.albedo[i * 3 + 1] = 0.9 * k;
        s.albedo[i * 3 + 2] = 0.83 * k;
        s.height[i] = 0.35;
        s.rough[i] = 0.88;
      }
    }
  }
  return s;
}

/** Woven upholstery/tablecloth fabric. */
export function fabric(size: number): Layer {
  const s = layer(size, 0.9, 1.4);
  const fine = fbm(size, 128, 2, 191);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const weave = ((x + y) % 4 < 2 ? 0.04 : -0.04) + (fine[i] - 0.5) * 0.08;
      shade(s, i, 0.92 + weave);
      s.height[i] = 0.5 + weave * 2;
      s.rough[i] = 0.88;
    }
  }
  return s;
}

/** Smooth raw poured concrete with subtle oil stains. */
export function concreteRaw(size: number): Layer {
  const s = concrete(size);
  for (let i = 0; i < size * size; i++) tint(s, i, 0.55, 0.56, 0.58);
  return s;
}

/** Brushed warm brass/bronze for railings, statue accents, frames. */
export function brass(size: number): Layer {
  const s = metal(size);
  s.metal = 0.82;
  for (let i = 0; i < size * size; i++) {
    tint(s, i, 0.86, 0.67, 0.32);
    s.rough[i] = Math.min(0.45, s.rough[i] * 0.8);
  }
  return s;
}
