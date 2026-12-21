import { fbm, seeded } from "./noise";
import { layer, mask, pixels, shade, tint, type Layer } from "./layer";

const ramp = (a: number, b: number, v: number) => Math.max(0, Math.min(1, (v - a) / (b - a)));

/** Cut-pile carpet: dense fibre noise, soft mottling and worn patches. */
export function carpet(size: number): Layer {
  const s = layer(size, 1, 1.3);
  const pile = fbm(size, 256, 1, 91),
    tuft = fbm(size, 128, 2, 92),
    wear = fbm(size, 4, 4, 93);
  for (let i = 0; i < size * size; i++) {
    const f = pile[i] * 0.6 + tuft[i] * 0.4;
    shade(s, i, (0.74 + f * 0.36) * (0.92 + wear[i] * 0.14));
    s.height[i] = 0.35 + f * 0.4;
  }
  return s;
}

/** Wallpaper seams every third of a repeat plus fine paper tooth and damp patches. */
function paper(s: Layer, seed: number) {
  const { size } = s;
  const tooth = fbm(size, 128, 2, seed),
    damp = fbm(size, 4, 5, seed + 1);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      s.height[i] += (tooth[i] - 0.5) * 0.08;
      shade(s, i, 0.96 + (tooth[i] - 0.5) * 0.06);
      if (damp[i] > 0.6) {
        const k = ramp(0.6, 0.78, damp[i]);
        tint(s, i, 1 - k * 0.12, 1 - k * 0.15, 1 - k * 0.28);
      }
      if (x % Math.round(size / 3) < 2) {
        s.height[i] -= 0.15;
        shade(s, i, 0.85);
      }
    }
}

/** Mono-yellow office wallpaper: thin stripes with small chevrons. */
export function wallpaper(size: number): Layer {
  const s = layer(size, 0.82, 1.2);
  const motif = mask(size, (c) => {
    const step = size / 12;
    for (let x = 0; x < size; x += step) c.fillRect(x, 0, size * 0.012, size);
    c.lineWidth = size * 0.008;
    for (let x = step / 2; x < size; x += step)
      for (let y = 0; y < size; y += step * 0.75) c.stroke(new Path2D(`M${x - step * 0.2} ${y}L${x} ${y + step * 0.25}L${x + step * 0.2} ${y}`));
  });
  for (let i = 0; i < size * size; i++) {
    shade(s, i, 1 - motif[i] * 0.1);
    tint(s, i, 1, 1 - motif[i] * 0.04, 1 - motif[i] * 0.12);
  }
  paper(s, 95);
  return s;
}

/** Flocked damask: raised satin motif on a matte ground. */
export function damask(size: number): Layer {
  const s = layer(size, 0.78, 2);
  const motif = mask(size, (c) => {
    const u = size / 4;
    const draw = (x: number, y: number) => {
      c.save();
      c.translate(x, y);
      c.beginPath();
      c.moveTo(0, -u * 0.85);
      c.bezierCurveTo(u * 0.62, -u * 0.5, u * 0.5, u * 0.2, 0, u * 0.85);
      c.bezierCurveTo(-u * 0.5, u * 0.2, -u * 0.62, -u * 0.5, 0, -u * 0.85);
      c.fill();
      c.globalCompositeOperation = "destination-out";
      c.beginPath();
      c.ellipse(0, -u * 0.05, u * 0.2, u * 0.36, 0, 0, 7);
      c.fill();
      c.globalCompositeOperation = "source-over";
      c.beginPath();
      c.ellipse(0, -u * 0.05, u * 0.09, u * 0.2, 0, 0, 7);
      c.fill();
      for (const sx of [-1, 1]) {
        c.beginPath();
        c.ellipse(sx * u * 0.62, -u * 0.38, u * 0.16, u * 0.08, sx * 0.7, 0, 7);
        c.ellipse(sx * u * 0.62, u * 0.38, u * 0.16, u * 0.08, -sx * 0.7, 0, 7);
        c.fill();
      }
      c.restore();
    };
    for (const [x, y] of [[1, 1], [3, 1], [0, 3], [2, 3], [4, 3], [0, -1], [2, -1], [4, -1]]) draw(x * u, y * u);
  });
  for (let i = 0; i < size * size; i++) {
    shade(s, i, 0.86 + motif[i] * 0.12);
    s.height[i] = 0.5 + motif[i] * 0.08;
    s.rough[i] = 0.82 - motif[i] * 0.32;
  }
  paper(s, 96);
  return s;
}

/** Lawn seen from above: thousands of short blades over darker soil. */
export function grass(size: number): Layer {
  const s = layer(size, 0.95, 2.4);
  const rand = seeded(101);
  const rgb = pixels(size, (c) => {
    c.fillStyle = "rgb(105,120,80)";
    c.fillRect(0, 0, size, size);
    c.lineCap = "round";
    for (let i = 0; i < 16000; i++) {
      const x = rand() * size,
        y = rand() * size,
        a = rand() * Math.PI * 2,
        l = 3 + rand() * 9,
        v = rand();
      c.strokeStyle = `rgb(${150 + v * 105},${185 + v * 70},${110 + v * 60})`;
      c.lineWidth = 0.8 + rand() * 1.2;
      for (const dx of [-size, 0, size])
        for (const dy of [-size, 0, size]) {
          if (x + dx < -12 || x + dx > size + 12 || y + dy < -12 || y + dy > size + 12) continue;
          c.beginPath();
          c.moveTo(x + dx, y + dy);
          c.lineTo(x + dx + Math.cos(a) * l, y + dy + Math.sin(a) * l);
          c.stroke();
        }
    }
  });
  const patch = fbm(size, 4, 4, 102);
  for (let i = 0; i < size * size; i++) {
    const r = rgb[i * 4] / 255,
      g = rgb[i * 4 + 1] / 255,
      b = rgb[i * 4 + 2] / 255;
    const k = 0.88 + patch[i] * 0.2;
    s.albedo[i * 3] = r * k;
    s.albedo[i * 3 + 1] = g * k;
    s.albedo[i * 3 + 2] = b * k;
    s.height[i] = (r + g + b) / 3;
  }
  return s;
}

/** Baled hay: crossing straw strands and two twine bands. */
export function hay(size: number): Layer {
  const s = layer(size, 0.92, 3);
  const rand = seeded(111);
  const rgb = pixels(size, (c) => {
    c.fillStyle = "rgb(150,120,60)";
    c.fillRect(0, 0, size, size);
    for (let i = 0; i < 7000; i++) {
      const x = rand() * size,
        y = rand() * size,
        a = (rand() - 0.5) * 0.9,
        l = 12 + rand() * 40,
        v = rand();
      c.strokeStyle = `rgb(${200 + v * 55},${170 + v * 70},${80 + v * 70})`;
      c.lineWidth = 0.8 + rand();
      for (const dx of [-size, 0, size]) {
        c.beginPath();
        c.moveTo(x + dx, y);
        c.lineTo(x + dx + Math.cos(a) * l, y + Math.sin(a) * l);
        c.stroke();
      }
    }
    c.fillStyle = "rgb(140,40,30)";
    c.fillRect(0, size * 0.3, size, size * 0.018);
    c.fillRect(0, size * 0.7, size, size * 0.018);
  });
  for (let i = 0; i < size * size; i++) {
    s.albedo[i * 3] = rgb[i * 4] / 255;
    s.albedo[i * 3 + 1] = rgb[i * 4 + 1] / 255;
    s.albedo[i * 3 + 2] = rgb[i * 4 + 2] / 255;
    s.height[i] = (rgb[i * 4] + rgb[i * 4 + 1]) / 510;
  }
  return s;
}
