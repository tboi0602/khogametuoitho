import { fbm, ridges, seeded } from "./noise";
import { layer, shade, tint, type Layer } from "./layer";

const ramp = (a: number, b: number, v: number) => Math.max(0, Math.min(1, (v - a) / (b - a)));

/** Running-bond brick: chipped edges, recessed mortar, a tone per brick. */
export function brick(size: number): Layer {
  const s = layer(size, 0.88, 5);
  const big = fbm(size, 8, 5, 11),
    fine = fbm(size, 128, 2, 12),
    chip = fbm(size, 32, 3, 13);
  const rows = 16,
    cols = 6,
    bh = size / rows,
    bw = size / cols;
  const rand = seeded(5);
  const tone = Array.from({ length: rows * cols }, () => [0.74 + rand() * 0.3, rand()]);
  for (let y = 0; y < size; y++) {
    const row = Math.floor(y / bh),
      ly = y - row * bh,
      shift = row % 2 ? bw / 2 : 0;
    for (let x = 0; x < size; x++) {
      const i = y * size + x,
        xx = (x + shift) % size,
        col = Math.floor(xx / bw),
        lx = xx - col * bw;
      const edge = Math.min(ly, bh - 1 - ly, lx, bw - 1 - lx) + (chip[i] - 0.5) * 4;
      if (edge < 2.6) {
        s.height[i] = 0.12 + fine[i] * 0.12;
        shade(s, i, 1.05 + fine[i] * 0.1);
        tint(s, i, 0.9, 0.92, 0.95);
        s.rough[i] = 0.97;
        continue;
      }
      const [k, hue] = tone[row * cols + col];
      const bevel = ramp(2.6, 6, edge);
      s.height[i] = 0.42 + 0.22 * bevel + fine[i] * 0.16 + big[i] * 0.08;
      shade(s, i, k * (0.84 + fine[i] * 0.2) * (0.9 + big[i] * 0.18));
      // Some bricks are fired darker and browner, a few are scorched.
      tint(s, i, 1, 0.94 + hue * 0.08, 0.9 + hue * 0.1);
      if (fine[i] > 0.78) {
        shade(s, i, 0.7);
        s.height[i] -= 0.1;
      }
      s.rough[i] = 0.82 + fine[i] * 0.12;
    }
  }
  return s;
}

/** Poured concrete: mottling, pores, hairline cracks and panel joints. */
export function concrete(size: number): Layer {
  const s = layer(size, 0.9, 3);
  const big = fbm(size, 4, 5, 21),
    mid = fbm(size, 16, 4, 22),
    pores = fbm(size, 256, 1, 23),
    stain = fbm(size, 6, 4, 24),
    crack = ridges(fbm(size, 8, 5, 25), 0.008);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      let h = 0.5 + (mid[i] - 0.5) * 0.25;
      let k = 0.78 + big[i] * 0.22 + (mid[i] - 0.5) * 0.12;
      if (stain[i] > 0.6) {
        k *= 1 - ramp(0.6, 0.8, stain[i]) * 0.16;
        tint(s, i, 0.98, 0.97, 0.92);
      }
      if (pores[i] < 0.07) {
        h -= 0.1;
        k *= 0.93;
      }
      if (crack[i] > 0 && big[i] > 0.6) {
        h -= crack[i] * 0.25;
        k *= 1 - crack[i] * 0.25;
      }
      // Formwork joints where pours meet.
      if (x < 2 || y < 2) {
        h = 0.3;
        k *= 0.9;
      }
      s.height[i] = h;
      shade(s, i, k);
      s.rough[i] = 0.95 - big[i] * 0.15;
    }
  return s;
}

/** Glazed square tiles with recessed grout; `dark` alternates for a checkerboard. */
export function tiles(size: number, per: number, dark = false): Layer {
  const s = layer(size, 0.25, 4);
  const fine = fbm(size, 64, 3, 31),
    big = fbm(size, 4, 4, 32);
  const step = size / per,
    grout = dark ? 2.2 : 3.2;
  const rand = seeded(33);
  const tone = Array.from({ length: per * per }, () => 0.94 + rand() * 0.08);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x,
        cx = Math.floor(x / step),
        cy = Math.floor(y / step);
      const lx = x - cx * step,
        ly = y - cy * step,
        edge = Math.min(lx, ly, step - 1 - lx, step - 1 - ly);
      if (edge < grout) {
        s.height[i] = 0.15;
        shade(s, i, dark ? 0.55 : 0.82 + fine[i] * 0.1);
        s.rough[i] = 0.92;
        continue;
      }
      s.height[i] = 0.5 + ramp(grout, grout + 4, edge) * 0.14 + (fine[i] - 0.5) * 0.04;
      let k = tone[cy * per + cx] * (0.96 + big[i] * 0.06);
      if (dark && (cx + cy) % 2) k *= 0.16;
      shade(s, i, k);
      s.rough[i] = 0.16 + fine[i] * 0.14 + big[i] * 0.08;
    }
  return s;
}

/** Polished marble slabs with warped veins. */
export function marble(size: number): Layer {
  const s = layer(size, 0.14, 1);
  const warp = fbm(size, 4, 6, 41, 0.55),
    vein = ridges(warp, 0.025),
    soft = ridges(fbm(size, 8, 5, 42), 0.06),
    cloud = fbm(size, 6, 4, 43);
  const half = size / 2;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const seam = x % half < 2 || y % half < 2;
      shade(s, i, seam ? 0.7 : 0.97 - vein[i] * 0.38 - soft[i] * 0.1 - (cloud[i] - 0.5) * 0.08);
      tint(s, i, 1, 0.99, 0.97);
      s.height[i] = seam ? 0.3 : 0.5;
      s.rough[i] = seam ? 0.6 : 0.1 + vein[i] * 0.12;
    }
  return s;
}
