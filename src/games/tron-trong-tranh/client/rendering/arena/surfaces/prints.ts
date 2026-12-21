import { fbm, seeded } from "./noise";
import { layer, pixels, type Layer } from "./layer";

// Busy, self-coloured prints. They give hiders something worth copying:
// a white box tint keeps the printed colours, a coloured tint shifts them.

/** Copy a canvas drawing into the albedo; luminance drives a soft relief. */
function fromCanvas(s: Layer, rgb: Uint8ClampedArray, relief: number) {
  const fibre = fbm(s.size, 128, 2, 141);
  for (let i = 0; i < s.size * s.size; i++) {
    const r = rgb[i * 4] / 255,
      g = rgb[i * 4 + 1] / 255,
      b = rgb[i * 4 + 2] / 255;
    const k = 0.94 + (fibre[i] - 0.5) * 0.1;
    s.albedo[i * 3] = r * k;
    s.albedo[i * 3 + 1] = g * k;
    s.albedo[i * 3 + 2] = b * k;
    s.height[i] = 0.5 + ((r + g + b) / 3 - 0.5) * relief + (fibre[i] - 0.5) * 0.12;
  }
  return s;
}

/** Kilim-style woven rug: stepped diamonds in bands with a zig-zag border. */
export function rug(size: number): Layer {
  const palette = ["#8e2430", "#1f3a5f", "#d9a441", "#efe2c4", "#2f6b4f", "#5a1f2a"];
  const rgb = pixels(size, (c) => {
    c.fillStyle = palette[0];
    c.fillRect(0, 0, size, size);
    const band = size / 4;
    for (let row = 0; row < 4; row++) {
      const y = row * band;
      c.fillStyle = palette[row % 2 ? 1 : 5];
      c.fillRect(0, y, size, band * 0.16);
      c.fillStyle = palette[3];
      for (let x = 0; x < size; x += band / 4) {
        c.beginPath();
        c.moveTo(x, y + band * 0.16);
        c.lineTo(x + band / 8, y + band * 0.26);
        c.lineTo(x + band / 4, y + band * 0.16);
        c.fill();
      }
      for (let x = band / 2; x < size + band; x += band) {
        const cy = y + band * 0.62;
        for (const [r, col] of [[band * 0.34, palette[2]], [band * 0.24, palette[1]], [band * 0.13, palette[3]], [band * 0.05, palette[0]]] as const) {
          c.fillStyle = col;
          c.beginPath();
          // Stepped diamond, like a woven motif.
          const step = r / 3;
          c.moveTo(x, cy - r);
          for (let k = 1; k <= 3; k++) c.lineTo(x + k * step, cy - r + k * step), c.lineTo(x + k * step, cy - r + (k + 0.6) * step);
          c.lineTo(x, cy + r);
          for (let k = 3; k >= 1; k--) c.lineTo(x - k * step, cy - r + (k + 0.6) * step), c.lineTo(x - k * step, cy - r + k * step);
          c.closePath();
          c.fill();
        }
      }
    }
  });
  return fromCanvas(layer(size, 1, 1.4), rgb, 0.25);
}

/** Abstract canvas: overlapping colour fields, circles and brush strokes. */
export function art(size: number): Layer {
  const rand = seeded(151);
  const palette = ["#e25b45", "#f2c14e", "#3d8fd1", "#4bb36b", "#8c3d6e", "#f4f1ea", "#1f2530", "#f29a2e", "#5cc9c0"];
  const pick = () => palette[Math.floor(rand() * palette.length)];
  const rgb = pixels(size, (c) => {
    c.fillStyle = "#efe6d2";
    c.fillRect(0, 0, size, size);
    for (let i = 0; i < 14; i++) {
      c.fillStyle = pick();
      c.fillRect(rand() * size, rand() * size, 40 + rand() * 160, 30 + rand() * 140);
    }
    for (let i = 0; i < 18; i++) {
      c.fillStyle = pick();
      c.beginPath();
      c.arc(rand() * size, rand() * size, 10 + rand() * 60, 0, 7);
      c.fill();
    }
    c.lineCap = "round";
    for (let i = 0; i < 26; i++) {
      c.strokeStyle = pick();
      c.lineWidth = 4 + rand() * 18;
      c.beginPath();
      const x = rand() * size,
        y = rand() * size;
      c.moveTo(x, y);
      c.quadraticCurveTo(x + (rand() - 0.5) * 300, y + (rand() - 0.5) * 300, x + (rand() - 0.5) * 300, y + (rand() - 0.5) * 300);
      c.stroke();
    }
  });
  return fromCanvas(layer(size, 0.7, 1), rgb, 0.12);
}

/** Awning or deck-chair canvas: wide colour stripes with thin pinstripes. */
export function stripes(size: number): Layer {
  const palette = ["#d9473b", "#f4f1ea", "#2f6fae", "#f4f1ea", "#f2c14e", "#f4f1ea"];
  const rgb = pixels(size, (c) => {
    const w = size / palette.length;
    palette.forEach((col, i) => {
      c.fillStyle = col;
      c.fillRect(i * w, 0, w, size);
      c.fillStyle = "rgba(0,0,0,0.12)";
      c.fillRect(i * w + w * 0.45, 0, 2, size);
    });
  });
  return fromCanvas(layer(size, 0.85, 1.2), rgb, 0.1);
}

/** Small glass tiles in a mixed palette with light grout. */
export function mosaic(size: number): Layer {
  const rand = seeded(161);
  const palette = ["#2f6fae", "#3fa3c4", "#5cc9c0", "#e8f4f6", "#1f3a5f", "#d9a441"];
  const per = 16,
    step = size / per;
  const rgb = pixels(size, (c) => {
    c.fillStyle = "#d8d4c8";
    c.fillRect(0, 0, size, size);
    for (let y = 0; y < per; y++)
      for (let x = 0; x < per; x++) {
        c.fillStyle = palette[Math.floor(rand() * palette.length)];
        c.fillRect(x * step + 1.5, y * step + 1.5, step - 3, step - 3);
      }
  });
  const s = fromCanvas(layer(size, 0.2, 4), rgb, 0);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x,
        lx = x % step,
        ly = y % step;
      const grout = lx < 1.5 || ly < 1.5 || lx > step - 1.5 || ly > step - 1.5;
      s.height[i] = grout ? 0.2 : 0.55;
      s.rough[i] = grout ? 0.9 : 0.15;
    }
  return s;
}
