import { fbm, ridges, seeded, streaks } from "./noise";
import { layer, mask, pixels, shade, tint, type Layer } from "./layer";

const ramp = (a: number, b: number, v: number) => Math.max(0, Math.min(1, (v - a) / (b - a)));

/** Wood grain shared by planks and crates: growth rings plus fibres along u. */
function grain(size: number, seed: number) {
  const warp = fbm(size, 4, 4, seed),
    fibres = streaks(size, 2, 128, 3, seed + 1);
  return (i: number, y: number, phase: number) => {
    const ring = 0.5 + 0.5 * Math.sin(y * 0.85 + warp[i] * 9 + phase);
    return { ring: ring ** 4, fibre: fibres[i] };
  };
}

/** Floorboards and wall panelling: staggered butt joints, a tone per board. */
export function planks(size: number, rows = 8): Layer {
  const s = layer(size, 0.62, 3);
  const wood = grain(size, 51),
    knots = fbm(size, 16, 2, 53);
  const bh = size / rows,
    rand = seeded(52);
  const boards = Array.from({ length: rows }, () => ({
    joints: [rand() * size, rand() * size],
    tone: [0.82 + rand() * 0.18, 0.82 + rand() * 0.18, 0.82 + rand() * 0.18],
    phase: rand() * 9,
  }));
  for (let y = 0; y < size; y++) {
    const row = Math.floor(y / bh),
      ly = y - row * bh,
      b = boards[row];
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const piece = x < b.joints[0] === x < b.joints[1] ? 0 : 1;
      const joint = Math.min(Math.abs(x - b.joints[0]), Math.abs(x - b.joints[1]));
      const g = wood(i, y, b.phase + piece * 3);
      if (ly < 2 || joint < 1.5) {
        s.height[i] = 0.2;
        shade(s, i, 0.6);
        s.rough[i] = 0.95;
        continue;
      }
      const knot = knots[i] > 0.82 ? ramp(0.82, 0.9, knots[i]) : 0;
      s.height[i] = 0.5 + ramp(2, 6, ly) * 0.06 - g.ring * 0.03 + (g.fibre - 0.5) * 0.06 - knot * 0.08;
      shade(s, i, b.tone[piece] * (0.95 - g.ring * 0.08 + (g.fibre - 0.5) * 0.12) * (1 - knot * 0.3));
      s.rough[i] = 0.55 + g.ring * 0.15 + (g.fibre - 0.5) * 0.1;
    }
  }
  return s;
}

/** Slatted crate face (uv 0..1 per face): frame, diagonal brace and nails. */
export function crate(size: number): Layer {
  const s = planks(size, 4);
  const frame = mask(size, (c) => {
    const w = size * 0.13;
    c.fillRect(0, 0, size, w);
    c.fillRect(0, size - w, size, w);
    c.fillRect(0, 0, w, size);
    c.fillRect(size - w, 0, w, size);
    c.lineWidth = w * 0.9;
    c.beginPath();
    c.moveTo(w, w);
    c.lineTo(size - w, size - w);
    c.stroke();
  });
  const nails = mask(size, (c) => {
    const w = size * 0.065;
    for (const [x, y] of [[w, w], [size - w, w], [w, size - w], [size - w, size - w]]) {
      c.beginPath();
      c.arc(x, y, size * 0.012, 0, 7);
      c.fill();
    }
  });
  const fibre = fbm(size, 64, 2, 57);
  for (let i = 0; i < size * size; i++) {
    tint(s, i, 0.86, 0.6, 0.34);
    if (frame[i] > 0.5) {
      s.height[i] = 0.78 + (fibre[i] - 0.5) * 0.06;
      shade(s, i, 1.08);
    }
    if (nails[i] > 0.5) {
      tint(s, i, 0.55, 0.6, 0.65);
      s.rough[i] = 0.4;
      s.height[i] += 0.08;
    }
  }
  return s;
}

/** Painted joinery: a soft brush texture over faint grain. */
export function painted(size: number): Layer {
  const s = layer(size, 0.6, 1);
  const g = streaks(size, 2, 64, 3, 61),
    blotch = fbm(size, 8, 4, 62);
  for (let i = 0; i < size * size; i++) {
    shade(s, i, 0.9 + (g[i] - 0.5) * 0.1 + (blotch[i] - 0.5) * 0.08);
    s.height[i] = 0.5 + (g[i] - 0.5) * 0.12;
    s.rough[i] = 0.5 + blotch[i] * 0.2;
  }
  return s;
}

/** Plaster or painted drywall: orange-peel bump, soft patches, a few hairlines. */
export function plaster(size: number): Layer {
  const s = layer(size, 0.86, 1.6);
  const peel = fbm(size, 64, 3, 71),
    patch = fbm(size, 4, 5, 72),
    crack = ridges(fbm(size, 4, 6, 73), 0.006);
  for (let i = 0; i < size * size; i++) {
    let k = 0.9 + (patch[i] - 0.5) * 0.12 + (peel[i] - 0.5) * 0.05,
      h = 0.5 + (peel[i] - 0.5) * 0.3;
    if (crack[i] > 0 && patch[i] > 0.55) {
      k *= 1 - crack[i] * 0.35;
      h -= crack[i] * 0.3;
    }
    shade(s, i, k);
    s.height[i] = h;
    s.rough[i] = 0.8 + patch[i] * 0.12;
  }
  return s;
}

/** Book spines on a shelf: colour comes from the texture, not the box tint. */
export function books(size: number): Layer {
  const s = layer(size, 0.7, 3);
  const rand = seeded(81);
  const rgb = pixels(size, (c) => {
    for (let x = 0; x < size; ) {
      const w = size * (0.04 + rand() * 0.07),
        top = rand() * size * 0.12;
      c.fillStyle = `hsl(${Math.floor(rand() * 360)},${30 + rand() * 35}%,${24 + rand() * 30}%)`;
      c.fillRect(x, top, w - 2, size - top);
      c.fillStyle = "rgba(240,215,150,0.7)";
      c.fillRect(x + 3, size * 0.18, w - 8, 5);
      c.fillRect(x + 3, size * 0.8, w - 8, 5);
      x += w;
    }
  });
  const fibre = fbm(size, 64, 2, 82);
  for (let i = 0; i < size * size; i++) {
    const a = rgb[i * 4 + 3] / 255;
    s.albedo[i * 3] = a ? rgb[i * 4] / 255 : 0.08;
    s.albedo[i * 3 + 1] = a ? rgb[i * 4 + 1] / 255 : 0.06;
    s.albedo[i * 3 + 2] = a ? rgb[i * 4 + 2] / 255 : 0.05;
    s.height[i] = a ? 0.55 + (fibre[i] - 0.5) * 0.06 : 0.1;
  }
  return s;
}
