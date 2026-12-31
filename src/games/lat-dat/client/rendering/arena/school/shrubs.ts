import type { CampusMesh } from "./campus-mesh";

type Random = () => number;
const leaves = ["#235b34", "#37733a", "#4b8538", "#65983d", "#7fa846"];
const bracts = ["#c9246c", "#de3f84", "#ee6ca4", "#d42b77", "#e85993"];

export function bougainvillea(m: CampusMesh, r: Random) {
  m.contact(0, 0.004, 0, 1.68, 1.68);
  m.rod("#8e452f", [0, 0, 0], [0, 0.082, 0], 0.298);
  m.tapered("#ad5236", 0, 0.07, 0, 0.413, 0.465);
  m.rod("#ca6e49", [0, 0.494, 0], [0, 0.589, 0], 0.44);
  m.ring("#df8c5b", 0, 0.574, 0, 0.429, [0, 1, 0]);
  m.ring("#833e2b", 0, 0.447, 0, 0.386, [0, 1, 0]);
  m.rod("#5c412d", [0, 0.581, 0], [0, 0.594, 0], 0.387);
  const rotOffset = r() * Math.PI * 2;
  for (let i = 0; i < 11; i++) {
    const a = rotOffset + i * 2.4 + (r() - 0.5) * 0.22,
      spread = i < 4 ? 0.14 + r() * 0.24 : 0.44 + r() * 0.25,
      x = Math.cos(a) * spread,
      z = Math.sin(a) * spread,
      y = 1.54 - 0.84 * spread + r() * 0.32;
    m.limb("#624830", [0, 0.57, 0], [x * 0.45, 0.98 + r() * 0.08, z * 0.45], 0.028);
    m.limb("#6e5437", [x * 0.45, 1, z * 0.45], [x, y, z], 0.017);
    m.foliage(leaves[i % 3], x * 0.84, y - 0.14, z * 0.84, 0.28, 0.21, 0.27, true);
    if (i % 2 === 0) {
      m.sprig("blossom", bracts[i % bracts.length], x, y + 0.05, z, 0.54 + r() * 0.2, 0.46, a, (r() - 0.5) * 0.5);
    }
    for (let j = 0; j < 4; j++) {
      const t = 2.4 * j + a,
        u = x + 0.14 * Math.cos(t),
        v = z + 0.14 * Math.sin(t),
        h = y + 0.13 * r() - 0.08;
      m.petal(leaves[(j + i) % 5], u, h - 0.118, v, 0.21, 0.15, 0.6 - r() * 1.34, t);
      if (j < 3) {
        for (let k = 0; k < 2; k++) {
          const tilt = 0.2 + r() * 0.96;
          m.petal(bracts[(i + j + k) % 5], u, h, v, 0.13, 0.115, tilt, t + k * 2.5);
        }
      }
    }
  }
}

export function roadsideShrub(m: CampusMesh, r: Random, height: number) {
  m.contact(0, 0.006, 0, 2.6, 2.48);
  const rot0 = r() * Math.PI * 2;
  const leanX = (r() - 0.5) * 0.16;
  const leanZ = (r() - 0.5) * 0.16;
  for (let i = 0; i < 7; i++) {
    const a = rot0 + 2.4 * i + (r() - 0.5) * 0.28,
      d = Math.sqrt(i / 6) * (0.64 + r() * 0.18),
      x = leanX + d * Math.cos(a),
      z = leanZ + d * Math.sin(a);
    const h = (0.76 - d * 0.56 + r() * 0.28) * height;
    m.limb("#5e4d33", [0, 0, 0], [x, h, z], 0.029);
    // Sculpted organic core + outward botanical leaf sprigs for natural bushy silhouette
    m.foliage(leaves[i % 2], x, h * 0.62, z, 0.28 + r() * 0.1, 0.38 * h, 0.28 + r() * 0.08);
    if (i % 2 === 0) {
      m.sprig(
        "broadleaf",
        leaves[2 + (i % 3)],
        x * 1.08,
        h * 0.78,
        z * 1.08,
        0.64 + r() * 0.26,
        0.58 + r() * 0.24,
        a,
        (r() - 0.5) * 0.4,
      );
    }
    for (let j = 0; j < 4; j++) {
      const t = a + 2.4 * j,
        tier = j / 3,
        reach = 0.16 - tier * 0.12,
        u = x + Math.cos(t) * reach,
        v = z + Math.sin(t) * reach;
      const tilt = -0.38 + tier * 1.26 + r() * 0.26;
      const tone = Math.min(4, Math.floor(tier * 2.4 + 2.6 * r()));
      m.petal(leaves[tone], u, h * (0.46 + 0.51 * tier), v, 0.29 + 0.18 * r(), 0.12 + 0.068 * r(), tilt, -t);
    }
  }
}
