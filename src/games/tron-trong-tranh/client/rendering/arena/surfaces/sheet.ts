import { fbm, ridges, seeded, streaks } from "./noise";
import { layer, mask, shade, tint, type Layer } from "./layer";

const ramp = (a: number, b: number, v: number) => Math.max(0, Math.min(1, (v - a) / (b - a)));

/** Brushed sheet metal: scratches, panel seams with rivets and some grime. */
export function metal(size: number): Layer {
  const s = layer(size, 0.4, 2, 0.55);
  const brush = streaks(size, 2, 256, 2, 121),
    grime = fbm(size, 4, 5, 122),
    rand = seeded(123);
  const marks = mask(size, (c) => {
    c.lineWidth = 0.7;
    for (let i = 0; i < 60; i++) {
      const x = rand() * size,
        y = rand() * size,
        a = rand() * Math.PI,
        l = 10 + rand() * 60;
      c.globalAlpha = 0.3 + rand() * 0.5;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      c.stroke();
    }
  });
  const rivets = mask(size, (c) => {
    for (const x of [10, size - 10])
      for (let y = size / 16; y < size; y += size / 8) {
        c.beginPath();
        c.arc(x, y, 3.2, 0, 7);
        c.fill();
      }
  });
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      let k = 0.86 + (brush[i] - 0.5) * 0.14 + marks[i] * 0.12,
        h = 0.5 + (brush[i] - 0.5) * 0.04 - marks[i] * 0.05 + rivets[i] * 0.3,
        r = 0.34 + (brush[i] - 0.5) * 0.1 - marks[i] * 0.1;
      const dirt = grime[i] > 0.62 ? ramp(0.62, 0.8, grime[i]) : 0;
      if (dirt) {
        tint(s, i, 1 - dirt * 0.25, 1 - dirt * 0.35, 1 - dirt * 0.45);
        r += dirt * 0.45;
      }
      if (x < 2 || x > size - 3) {
        h = 0.15;
        k *= 0.7;
      }
      shade(s, i, k);
      s.height[i] = h;
      s.rough[i] = r;
    }
  return s;
}

/** Sheet ice: glassy, with frost patches and white fracture lines. */
export function ice(size: number): Layer {
  const s = layer(size, 0.08, 1.6);
  const frost = fbm(size, 8, 5, 131),
    crack = ridges(fbm(size, 4, 6, 132), 0.01),
    fine = ridges(fbm(size, 16, 4, 133), 0.008);
  for (let i = 0; i < size * size; i++) {
    const f = ramp(0.55, 0.8, frost[i]),
      c = Math.max(crack[i], fine[i] * 0.6);
    shade(s, i, 0.9 + f * 0.1 + c * 0.1);
    tint(s, i, 0.97, 0.99, 1);
    s.height[i] = 0.5 - c * 0.35 + f * 0.05;
    s.rough[i] = 0.06 + f * 0.4 + c * 0.3;
  }
  return s;
}
