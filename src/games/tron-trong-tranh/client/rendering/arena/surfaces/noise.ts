// Seeded, tileable value noise for procedural surface textures.

export type Rand = () => number;

export function seeded(seed: number): Rand {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/** One octave: `cx` by `cy` lattice points, wrapping at the edges. */
function octave(size: number, cx: number, cy: number, rand: Rand, out: Float32Array, amp: number) {
  const lattice = new Float32Array(cx * cy);
  for (let i = 0; i < lattice.length; i++) lattice[i] = rand();
  for (let y = 0; y < size; y++) {
    const fy = (y * cy) / size,
      y0 = Math.floor(fy),
      ty = smooth(fy - y0),
      r0 = (y0 % cy) * cx,
      r1 = ((y0 + 1) % cy) * cx;
    for (let x = 0; x < size; x++) {
      const fx = (x * cx) / size,
        x0 = Math.floor(fx),
        tx = smooth(fx - x0),
        c0 = x0 % cx,
        c1 = (x0 + 1) % cx;
      const top = lattice[r0 + c0] + (lattice[r0 + c1] - lattice[r0 + c0]) * tx;
      const bottom = lattice[r1 + c0] + (lattice[r1 + c1] - lattice[r1 + c0]) * tx;
      out[y * size + x] += (top + (bottom - top) * ty) * amp;
    }
  }
}

/** Fractal noise in [0, 1], tileable because every octave's cells divide `size`. */
export function fbm(size: number, cells: number, octaves: number, seed: number, gain = 0.5) {
  return streaks(size, cells, cells, octaves, seed, gain);
}

/** Fractal noise stretched along one axis (wood grain, brushed metal). */
export function streaks(size: number, cx: number, cy: number, octaves: number, seed: number, gain = 0.5) {
  const out = new Float32Array(size * size);
  const rand = seeded(seed);
  let amp = 1,
    total = 0;
  for (let o = 0; o < octaves && cx <= size && cy <= size; o++, cx *= 2, cy *= 2) {
    octave(size, cx, cy, rand, out, amp);
    total += amp;
    amp *= gain;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

/** Ridged noise for veins and cracks: bright thin lines where the field crosses 0.5. */
export function ridges(field: Float32Array, width: number) {
  const out = new Float32Array(field.length);
  for (let i = 0; i < field.length; i++)
    out[i] = Math.max(0, 1 - Math.abs(field[i] - 0.5) / width);
  return out;
}
