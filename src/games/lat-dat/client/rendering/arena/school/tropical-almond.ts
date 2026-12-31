import { wings, depth, storey, wingBack, type Site } from "../../../../logic/solo/maps/school/plan";
import type { CampusMesh } from "./campus-mesh";

// Authentic Vietnamese Cây Bàng (Terminalia catappa) modelled directly from real reference photography:
// rugged slightly leaning/forked brown trunk, wide crooked horizontal-to-arching woody boughs visible
// through airy gaps, and abundant sunlit obovate leaf-rosette clusters (NO bulky green pancake blobs!).
const bàngShaded = ["#5f8054", "#6e905e", "#7ea068"];
const bàngSunlit = ["#9dc270", "#afd07a", "#bedc84", "#91b866"];
const bàngAutumn = ["#be6234", "#d27a40"];
const bàngBarks = ["#9c8c7c", "#8e7f70", "#aa9b8b", "#837568"];

export function treeClearance(tree: Site, width: number, defaultBottom: number) {
  // Include outer twigs, alpha leaf rosettes, and wind sway so trees stay clear of every classroom wing.
  const reach = width * 1.32 + 1.95;
  let bottom = defaultBottom,
    sx = 1,
    sz = 1;
  for (const wing of wings) {
    const along = Math.abs(wing.turn === 1 ? tree.z - wing.z : tree.x - wing.x) - wing.span / 2;
    const across = wing.turn === 1 ? tree.x - wing.x : wing.turn === 2 ? wing.z - tree.z : tree.z - wing.z;
    const gap = Math.max(across - depth / 2, wingBack(wing.id) - across);
    if (Math.max(along, gap) > reach + 1) continue;
    if (wing.floors === 1) {
      bottom = Math.max(bottom, wing.base + storey + 3.0);
    } else if (gap > along) sz = Math.min(sz, Math.max(0.32, (gap - 1.2) / reach));
    else sx = Math.min(sx, Math.max(0.32, (along - 1.2) / reach));
  }
  return { bottom, sx, sz };
}

/** Draws a naturally leaning, curving multi-segment tapered trunk with fluted root buttresses. */
export function organicTrunk(
  m: CampusMesh,
  rnd: () => number,
  h: number,
  baseR: number,
  leanMag: number,
  barkTint: string,
) {
  const bark = m.weathered("bark");
  const leanAngle = rnd() * Math.PI * 2;
  const lx = Math.cos(leanAngle) * leanMag;
  const lz = Math.sin(leanAngle) * leanMag;
  const kinkX = (rnd() - 0.5) * leanMag * 0.9;
  const kinkZ = (rnd() - 0.5) * leanMag * 0.9;

  // Flared fluted root buttress gripping the soil inside the curb
  m.roots(bark, 0.08, baseR * 0.98, Math.min(1.55, h * 0.14), leanAngle, barkTint);

  const p0: [number, number, number] = [0, 0.1, 0];
  const p1: [number, number, number] = [lx * 0.42 + kinkX * 0.35, h * 0.34, lz * 0.42 + kinkZ * 0.35];
  const p2: [number, number, number] = [lx * 0.85 - kinkX * 0.25, h * 0.66, lz * 0.85 - kinkZ * 0.25];
  const p3: [number, number, number] = [lx * 0.62, h * 0.91, lz * 0.62];

  m.limb(bark, p0, p1, baseR, barkTint);
  m.limb(bark, p1, p2, baseR * 0.68, barkTint);
  m.limb(bark, p2, p3, baseR * 0.44, barkTint);

  return {
    bark,
    pointAt(frac: number): [number, number, number] {
      const f = Math.max(0, Math.min(1, frac));
      if (f < 0.34) {
        const t = f / 0.34;
        return [p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t, p0[2] + (p1[2] - p0[2]) * t];
      }
      if (f < 0.66) {
        const t = (f - 0.34) / 0.32;
        return [p1[0] + (p2[0] - p1[0]) * t, p1[1] + (p2[1] - p1[1]) * t, p1[2] + (p2[2] - p1[2]) * t];
      }
      const t = (f - 0.66) / 0.34;
      return [p2[0] + (p3[0] - p2[0]) * t, p2[1] + (p3[1] - p2[1]) * t, p2[2] + (p3[2] - p2[2]) * t];
    },
  };
}

export function almondTree(m: CampusMesh, rnd: () => number, tree: Site & { h: number }) {
  const mature = tree.h > 15;
  // Authentic wide, spreading Cây Bàng proportion (broad airy crown over a sturdy leaning trunk)
  const rawH = (mature ? 12.2 : 8.4) + rnd() * 2.6;
  const width = (mature ? 6.1 : 4.2) + rnd() * 1.45;
  const bearing = rnd() * Math.PI * 2;
  const barkTint = bàngBarks[Math.floor(rnd() * bàngBarks.length)];
  const autumnChance = rnd() < 0.32 ? 0.08 : 0.015;

  m.treeCurb();
  for (let i = 0; i < 24; i++) {
    const rad = 0.42 + rnd() * 0.18;
    const ang = i * 2.399 + rnd() * 0.25;
    m.petal(
      i % 2 ? "#426c2d" : "#64893b",
      rad * Math.cos(ang),
      0.148,
      rad * Math.sin(ang),
      0.15 + rnd() * 0.05,
      0.044,
      0.56 + 0.42 * rnd(),
      ang,
    );
  }

  const baseR = (mature ? 0.45 : 0.27) * (0.9 + rnd() * 0.22);
  const { bottom, sx, sz } = treeClearance(tree, width, rawH * (0.34 + rnd() * 0.07));
  const crownTopH = Math.max(rawH, bottom + 3.6);
  const trunk = organicTrunk(m, rnd, crownTopH * 0.88, baseR, 0.24 + rnd() * 0.32, barkTint);
  const tiers = 3;

  const pickShaded = () => bàngShaded[Math.floor(rnd() * bàngShaded.length)];
  const pickSunlit = () =>
    rnd() < autumnChance
      ? bàngAutumn[Math.floor(rnd() * bàngAutumn.length)]
      : bàngSunlit[Math.floor(rnd() * bàngSunlit.length)];

  m.local([0, 0, 0], [sx, 1, sz], () => {
    // Classic gnarled secondary fork rising off the main trunk (just like Image 2!)
    const lowFork = trunk.pointAt(Math.max(0.45, (bottom - 0.1) / (crownTopH * 0.88)));
    lowFork[1] = Math.max(lowFork[1], bottom - 0.15);
    const forkDir = bearing + 0.7;
    const forkTip: [number, number, number] = [
      lowFork[0] + Math.cos(forkDir) * 0.85,
      Math.min(crownTopH * 0.84, lowFork[1] + 2.4),
      lowFork[2] + Math.sin(forkDir) * 0.85,
    ];
    m.limb(trunk.bark, lowFork, forkTip, baseR * 0.56, barkTint);

    // 3 airy, wide-spreading horizontal/arched woody bough tiers clothed in crisp obovate leaf rosettes!
    for (let layer = 0; layer < tiers; layer++) {
      const frac = layer / (tiers - 1);
      const y = bottom + (crownTopH * 0.86 - bottom) * frac;
      const tierProfile = [1.0, 0.88, 0.62][layer] ?? 0.58;
      const span = width * tierProfile * (0.9 + rnd() * 0.2);
      const branches = (mature ? 7 : 6) - layer;
      const rootPt = trunk.pointAt(Math.min(0.95, y / (crownTopH * 0.88)));
      rootPt[1] = Math.max(rootPt[1], bottom - 0.12);

      for (let j = 0; j < branches; j++) {
        const a = bearing + layer * 1.93 + (j * Math.PI * 2) / branches + (rnd() - 0.5) * 0.45;
        const dx = Math.cos(a),
          dz = Math.sin(a);
        const len = span * (0.72 + rnd() * 0.3);

        // Crooked 2-segment spreading bàng bough (clearly visible dark wood weaving through leaves!)
        const elbowR = len * (0.48 + rnd() * 0.12);
        const elbowX = rootPt[0] + elbowR * dx + (rnd() - 0.5) * 0.35;
        const elbowZ = rootPt[2] + elbowR * dz + (rnd() - 0.5) * 0.35;
        const elbowY = y + 0.18 + rnd() * 0.52;

        m.limb(
          trunk.bark,
          [rootPt[0], Math.max(bottom - 0.1, y - 0.18), rootPt[2]],
          [elbowX, elbowY, elbowZ],
          (mature ? 0.15 : 0.105) - layer * 0.018,
          barkTint,
        );

        // Inner shaded rosette cluster sitting along the mid-bough (leaves woody bough visible below!)
        const innerScale = 1.45 + len * 0.16;
        m.sprig(
          "broadleaf",
          pickShaded(),
          elbowX,
          elbowY + 0.38,
          elbowZ,
          innerScale,
          innerScale * 0.66,
          a + rnd() * 1.4,
          (rnd() - 0.5) * 0.28,
        );

        // Two wide horizontal zig-zag forks fanning outward with layered shaded + bright tip rosettes!
        for (const s of [-1, 1]) {
          const sa = a + s * (0.34 + rnd() * 0.16);
          const tipLen = len * (0.88 + rnd() * 0.18);
          const tx = rootPt[0] + Math.cos(sa) * tipLen;
          const tz = rootPt[2] + Math.sin(sa) * tipLen;
          const ty = elbowY + 0.22 + (rnd() - 0.25) * 0.58;

          m.limb(trunk.bark, [elbowX, elbowY, elbowZ], [tx, ty, tz], 0.056 - layer * 0.008, barkTint);

          // Shaded underside rosette + bright sunlit young-leaf tip rosettes (just like Image 2!)
          const cardW = 1.42 + rnd() * 0.55;
          m.sprig(
            "broadleaf",
            pickShaded(),
            (elbowX + tx) * 0.52,
            (elbowY + ty) * 0.5 + 0.24,
            (elbowZ + tz) * 0.52,
            cardW,
            cardW * 0.62,
            sa + 0.8,
            (rnd() - 0.5) * 0.3,
          );
          m.sprig(
            "broadleaf",
            pickSunlit(),
            tx,
            ty + 0.26,
            tz,
            cardW * 1.08,
            cardW * 0.68,
            sa + rnd() * 1.2,
            (rnd() - 0.5) * 0.34,
          );
          // Secondary outer feathery sunlit tip sprig extending raggedly into the sky
          const tipOut = 0.55 + rnd() * 0.42;
          m.sprig(
            "broadleaf",
            pickSunlit(),
            tx + Math.cos(sa) * tipOut,
            ty + 0.42 + rnd() * 0.28,
            tz + Math.sin(sa) * tipOut,
            cardW * 0.86,
            cardW * 0.58,
            sa + s * 0.9,
            (rnd() - 0.5) * 0.42,
          );
        }
      }
    }

    // Subtle dark-green core at central crown heart (tiny, never bulges like a pancake!) + sunlit top rosettes
    const apex = trunk.pointAt(0.95);
    m.canopy(bàngShaded[0], apex[0], crownTopH * 0.82, apex[2], width * 0.32, 0.45, width * 0.3, 2, bearing);
    for (let k = 0; k < 7; k++) {
      const a = bearing + k * 0.92 + rnd() * 0.25;
      const rad = 0.55 + rnd() * width * 0.38;
      const sc = 1.48 + rnd() * 0.48;
      m.sprig(
        "broadleaf",
        k % 3 === 0 ? pickShaded() : pickSunlit(),
        apex[0] + Math.cos(a) * rad,
        crownTopH * 0.88 + 0.25 + rnd() * 0.55,
        apex[2] + Math.sin(a) * rad,
        sc,
        sc * 0.66,
        a,
        (rnd() - 0.5) * 0.3,
      );
    }
  });

  // Scattered fallen dry Bàng leaves around the curb
  for (let i = 0; i < 12; i++) {
    const a = i * 2.399 + rnd() * 0.4;
    const rad = 0.95 + rnd() * 3.8;
    m.petal(
      i % 4 === 0 ? "#a55d30" : i % 2 ? "#b19d4e" : "#96823b",
      Math.sin(a) * rad,
      0.025,
      Math.cos(a) * rad,
      0.18 + rnd() * 0.05,
      0.095,
      0.03,
      a,
    );
  }
  m.fallingLeaf(-width * 0.6 * sx, bottom + 0.45, 0.55, "#b5a04b");
}
