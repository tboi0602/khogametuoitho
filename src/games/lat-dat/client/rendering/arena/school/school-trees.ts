import { grounds, type Site } from "../../../../logic/solo/maps/school/plan";
import type { CampusMesh } from "./campus-mesh";
import { almondTree, organicTrunk, treeClearance } from "./tropical-almond";

// 1. Phượng Vĩ (Delonix regia) — iconic Vietnamese summer schoolyard flame tree!
const phoenixGreens = ["#4c8844", "#5d994b", "#71aa54", "#86ba5d", "#99c868"];
const phoenixReds = ["#cc2e19", "#df4420", "#ea5c27", "#f27532", "#c42916"];

// 2. Xà Cừ / Cổ Thụ (Khaya senegalensis) — towering ancient shade tree with deep billowing emerald crown!
const mahoganyGreens = ["#3b6e44", "#487d4b", "#578c52", "#689b5b", "#7aaa64"];

// 3. Bằng Lăng Tím (Lagerstroemia speciosa) & Muồng Hoàng Yến (Cassia fistula)
const blossomGreens = ["#4f834a", "#609452", "#74a65b", "#88b666"];
const crapeMyrtlePurples = ["#865cb5", "#9b6fd0", "#af86e0", "#c29eed"];
const goldenShowerYellows = ["#d49b1d", "#e5b027", "#f0c63d", "#f5d45c"];

function flamboyantTree(m: CampusMesh, rnd: () => number, tree: Site & { h: number }) {
  const mature = tree.h > 15;
  const width = (mature ? 6.1 : 4.1) + rnd() * 1.45;
  const bearing = rnd() * Math.PI * 2;
  const barkTint = rnd() > 0.5 ? "#bdb5aa" : "#c8c0b4"; // smooth pale grey-brown Phượng Vĩ bark

  m.treeCurb();
  const baseR = (mature ? 0.44 : 0.28) * (0.92 + rnd() * 0.18);
  const rawH = (mature ? 12.6 : 8.8) + rnd() * 2.9;
  const { bottom, sx, sz } = treeClearance(tree, width, rawH * (0.48 + rnd() * 0.08));
  const h = Math.max(rawH, bottom + 3.1);
  // Grow straight above single-storey eaves before spreading its wide umbrella limbs
  const forkY = Math.max(bottom - 0.12, h * 0.46);
  const trunk = organicTrunk(m, rnd, forkY * 1.18, baseR, 0.22 + rnd() * 0.24, barkTint);

  m.local([0, 0, 0], [sx, 1, sz], () => {
    const forkPt = trunk.pointAt(0.86);
    forkPt[1] = Math.max(forkPt[1], bottom - 0.18);
    const boughs = 5 + Math.floor(rnd() * 3); // 5-7 gracefully arching wide umbrella limbs

    for (let j = 0; j < boughs; j++) {
      const a = bearing + (j * Math.PI * 2) / boughs + (rnd() - 0.5) * 0.42;
      const dx = Math.cos(a),
        dz = Math.sin(a);
      const len = width * (0.76 + rnd() * 0.26);
      const midR = len * 0.48;
      const midY = bottom + 0.35 + (h - bottom) * (0.28 + rnd() * 0.2);
      const tipY = bottom + 0.55 + (h - bottom) * (0.64 + rnd() * 0.26);

      const midPt: [number, number, number] = [forkPt[0] + dx * midR, midY, forkPt[2] + dz * midR];
      const tipPt: [number, number, number] = [forkPt[0] + dx * len * 0.92, tipY, forkPt[2] + dz * len * 0.92];

      m.limb(trunk.bark, forkPt, midPt, baseR * 0.52, barkTint);
      m.limb(trunk.bark, midPt, tipPt, baseR * 0.3, barkTint);

      // Wide airy feathery umbrella pads
      const padW = 1.0 + len * 0.2;
      m.canopy(
        phoenixGreens[j % 3],
        midPt[0] + dx * 0.35,
        midY + 0.45,
        midPt[2] + dz * 0.35,
        padW * 0.86,
        0.34,
        padW * 0.8,
        2,
        a,
      );

      for (const s of [-1, 1]) {
        const sa = a + s * (0.3 + rnd() * 0.14);
        const subLen = len * (0.84 + rnd() * 0.16);
        const ux = forkPt[0] + Math.cos(sa) * subLen;
        const uz = forkPt[2] + Math.sin(sa) * subLen;
        const uy = tipY + (rnd() - 0.3) * 0.46;
        m.limb(trunk.bark, midPt, [ux, uy, uz], baseR * 0.2, barkTint);

        // Flat airy foliage pad + lush overarching feathery pinnate fronds & red blossoms!
        const cW = 0.72 + len * 0.14;
        m.canopy(
          phoenixGreens[1 + Math.floor(rnd() * 4)],
          ux,
          uy + 0.22,
          uz,
          cW,
          0.28,
          cW * 0.92,
          2,
          sa,
          (rnd() - 0.5) * 0.16,
        );

        for (let k = 0; k < 4; k++) {
          const ka = sa + (k - 1.5) * 0.75 + (rnd() - 0.5) * 0.35;
          const kr = cW * (0.5 + rnd() * 0.45);
          const sc = 1.48 + rnd() * 0.58;
          m.sprig(
            "pinnate",
            phoenixGreens[2 + ((k + j) % 3)],
            ux + Math.cos(ka) * kr,
            uy + 0.2 + (rnd() - 0.4) * 0.36,
            uz + Math.sin(ka) * kr,
            sc,
            sc * 0.74,
            ka,
            (rnd() - 0.5) * 0.42,
          );
        }

        // Rich crimson-vermilion Phượng Vĩ blossom bursts crowning the sunlit upper canopy!
        const blooms = 3 + (rnd() > 0.4 ? 1 : 0);
        for (let b = 0; b < blooms; b++) {
          const ba = sa + (rnd() - 0.5) * 1.5;
          const br = cW * (0.2 + rnd() * 0.75);
          const bs = 1.32 + rnd() * 0.56;
          m.sprig(
            "blossom",
            phoenixReds[Math.floor(rnd() * phoenixReds.length)],
            ux + Math.cos(ba) * br,
            uy + 0.46 + rnd() * 0.36,
            uz + Math.sin(ba) * br,
            bs,
            bs * 0.76,
            ba,
            (rnd() - 0.5) * 0.38,
          );
        }
      }
    }

    // Center umbrella crown + fiery flower clusters on top
    m.canopy(phoenixGreens[3], forkPt[0], h + 0.08, forkPt[2], width * 0.46, 0.42, width * 0.44, 2, bearing);
    for (let k = 0; k < 8; k++) {
      const a = bearing + k * 0.8 + rnd() * 0.25;
      const rad = 0.5 + rnd() * width * 0.42;
      m.sprig(
        k % 3 !== 0 ? "blossom" : "pinnate",
        k % 3 !== 0 ? phoenixReds[k % phoenixReds.length] : phoenixGreens[4],
        forkPt[0] + Math.cos(a) * rad,
        h + 0.38 + rnd() * 0.25,
        forkPt[2] + Math.sin(a) * rad,
        1.55 + rnd() * 0.45,
        1.15,
        a,
      );
    }
  });

  // Scattered fallen scarlet Phượng Vĩ petals around the stone curb!
  for (let i = 0; i < 28; i++) {
    const a = i * 2.399 + rnd() * 0.45;
    const rad = 0.85 + rnd() * 4.3;
    m.petal(
      phoenixReds[i % phoenixReds.length],
      Math.sin(a) * rad,
      0.024,
      Math.cos(a) * rad,
      0.13 + rnd() * 0.05,
      0.075,
      0.04,
      a,
    );
  }
  m.fallingLeaf(-width * 0.55 * sx, bottom + 0.4, 0.6, "#e34a24");
}

function mahoganyTree(m: CampusMesh, rnd: () => number, tree: Site & { h: number }) {
  const mature = tree.h > 15;
  const width = (mature ? 5.6 : 3.4) + rnd() * 1.5;
  const bearing = rnd() * Math.PI * 2;
  const barkTint = rnd() > 0.5 ? "#9c9184" : "#8b8175"; // dark rugged old-growth bark

  m.treeCurb();
  const baseR = (mature ? 0.58 : 0.34) * (0.92 + rnd() * 0.22);
  const rawH = (mature ? 16.2 : 11.4) + rnd() * 4.2;
  const { bottom, sx, sz } = treeClearance(tree, width, rawH * (0.4 + rnd() * 0.07));
  const h = Math.max(rawH, bottom + 4.2);
  const trunkH = Math.max(bottom + 0.65, h * 0.72);
  const trunk = organicTrunk(m, rnd, trunkH, baseR, 0.22 + rnd() * 0.28, barkTint);

  m.local([0, 0, 0], [sx, 1, sz], () => {
    const crownBase = trunk.pointAt(0.88);
    crownBase[1] = Math.max(crownBase[1], bottom + 0.15);
    const mainLimbs = mature ? 6 : 4;

    // Towering multi-dome billowing Xà Cừ silhouette (tall & irregular, very different from flat Bàng!)
    for (let j = 0; j < mainLimbs; j++) {
      const a = bearing + (j * Math.PI * 2) / mainLimbs + (rnd() - 0.5) * 0.5;
      const dx = Math.cos(a),
        dz = Math.sin(a);
      const reach = width * (0.58 + rnd() * 0.36);
      const domeR = (mature ? 1.75 : 1.2) + rnd() * 0.55;
      const rise = Math.max(bottom + domeR * 0.85, bottom + (h - bottom) * (0.38 + rnd() * 0.48));
      const endPt: [number, number, number] = [crownBase[0] + dx * reach, rise, crownBase[2] + dz * reach];

      m.limb(trunk.bark, crownBase, endPt, baseR * 0.48, barkTint);

      // Subtle inner shade core + airy billowing leaf rosette clusters (avoids chunky dark balls!)
      m.canopy(
        mahoganyGreens[j % 2],
        endPt[0],
        endPt[1] + domeR * 0.36,
        endPt[2],
        domeR * 0.68,
        domeR * 0.46,
        domeR * 0.64,
        1,
        a,
        (rnd() - 0.5) * 0.22,
      );

      for (let sub = 0; sub < 2; sub++) {
        const sa = a + (sub === 0 ? -0.58 : 0.58) + (rnd() - 0.5) * 0.3;
        const sr = domeR * (0.68 + rnd() * 0.3);
        const sxPt = endPt[0] + Math.cos(sa) * sr;
        const szPt = endPt[2] + Math.sin(sa) * sr;
        const syPt = endPt[1] + domeR * (0.48 + rnd() * 0.32);
        m.limb(trunk.bark, endPt, [sxPt, syPt, szPt], baseR * 0.24, barkTint);
        for (let k = 0; k < 3; k++) {
          const ka = sa + (k - 1) * 0.95;
          const sc = 1.68 + rnd() * 0.62;
          m.sprig(
            "broadleaf",
            mahoganyGreens[1 + ((j + k) % 4)],
            sxPt + Math.cos(ka) * domeR * 0.52,
            syPt + (rnd() - 0.3) * 0.55,
            szPt + Math.sin(ka) * domeR * 0.52,
            sc,
            sc * 0.82,
            ka,
            (rnd() - 0.5) * 0.4,
          );
        }
      }
    }

    // High towering upper billowing crest
    const crestR = (mature ? 1.55 : 1.08) + rnd() * 0.38;
    m.canopy(
      mahoganyGreens[2],
      crownBase[0] + (rnd() - 0.5) * 0.55,
      h - crestR * 0.24,
      crownBase[2] + (rnd() - 0.5) * 0.55,
      crestR * 0.82,
      crestR * 0.56,
      crestR * 0.78,
      1,
      bearing,
    );
    for (let k = 0; k < 8; k++) {
      const a = bearing + k * 0.8;
      m.sprig(
        "broadleaf",
        mahoganyGreens[2 + (k % 3)],
        crownBase[0] + Math.cos(a) * crestR * 0.92,
        h + rnd() * 0.5,
        crownBase[2] + Math.sin(a) * crestR * 0.92,
        1.75 + rnd() * 0.55,
        1.32,
        a,
      );
    }
  });
}

function blossomTree(m: CampusMesh, rnd: () => number, tree: Site & { h: number }, golden: boolean) {
  const width = 3.2 + rnd() * 1.25;
  const bearing = rnd() * Math.PI * 2;
  const barkTint = golden ? "#b7aa97" : "#cbbdb0";
  const petals = golden ? goldenShowerYellows : crapeMyrtlePurples;

  m.treeCurb();
  const baseR = 0.24 + rnd() * 0.08;
  const rawH = 8.6 + rnd() * 3.1;
  const { bottom, sx, sz } = treeClearance(tree, width, rawH * 0.42);
  const h = Math.max(rawH, bottom + 3.4);
  const trunk = organicTrunk(m, rnd, Math.max(bottom + 0.85, h * 0.78), baseR, 0.2 + rnd() * 0.22, barkTint);

  m.local([0, 0, 0], [sx, 1, sz], () => {
    const fork = trunk.pointAt(0.84);
    fork[1] = Math.max(fork[1], bottom + 0.1);
    const limbs = 6 + Math.floor(rnd() * 2);

    // Compact inner crown core so Bằng Lăng / Muồng reads as airy branching foliage + flowers, never heavy green boulders!
    m.canopy(
      blossomGreens[0],
      fork[0],
      bottom + (h - bottom) * 0.56,
      fork[2],
      width * 0.28,
      (h - bottom) * 0.18,
      width * 0.26,
      1,
      bearing,
    );

    for (let j = 0; j < limbs; j++) {
      const a = bearing + (j * Math.PI * 2) / limbs + (rnd() - 0.5) * 0.42;
      const dx = Math.cos(a),
        dz = Math.sin(a);
      const reach = width * (0.52 + rnd() * 0.3);
      const cR = 0.84 + rnd() * 0.3;
      const topY = Math.max(bottom + cR * 0.75, bottom + (h - bottom) * (0.4 + rnd() * 0.48));
      const tip: [number, number, number] = [fork[0] + dx * reach, topY, fork[2] + dz * reach];

      m.limb(trunk.bark, fork, tip, baseR * 0.45, barkTint);
      // Mid-branch broadleaf cluster + forked twig + layered violet/golden blossom sprays
      const midX = (fork[0] + tip[0]) * 0.56;
      const midY = (fork[1] + tip[1]) * 0.54 + 0.26;
      const midZ = (fork[2] + tip[2]) * 0.56;
      m.sprig("broadleaf", blossomGreens[j % 2], midX, midY, midZ, 1.48, 1.05, a + 0.6, (rnd() - 0.5) * 0.35);

      for (let k = 0; k < 4; k++) {
        const ka = a + (k - 1.5) * 0.78 + (rnd() - 0.5) * 0.35;
        const kr = cR * (0.38 + rnd() * 0.52);
        const sc = 1.48 + rnd() * 0.52;
        m.sprig(
          k % 2 === 0 ? "blossom" : "broadleaf",
          k % 2 === 0 ? petals[(j + k) % petals.length] : blossomGreens[1 + ((j + k) % 3)],
          tip[0] + Math.cos(ka) * kr,
          tip[1] + 0.28 + (rnd() - 0.35) * 0.45,
          tip[2] + Math.sin(ka) * kr,
          sc,
          sc * (golden ? 0.96 : 0.78),
          ka,
          (rnd() - 0.5) * 0.38,
        );
      }
    }

    const crownTop = trunk.pointAt(0.95);
    for (let k = 0; k < 7; k++) {
      const a = bearing + k * 0.9;
      m.sprig(
        k % 3 !== 0 ? "blossom" : "broadleaf",
        k % 3 !== 0 ? petals[k % petals.length] : blossomGreens[2 + (k % 2)],
        crownTop[0] + Math.cos(a) * (0.65 + rnd() * 0.65),
        h + 0.08 + rnd() * 0.34,
        crownTop[2] + Math.sin(a) * (0.65 + rnd() * 0.65),
        1.52 + rnd() * 0.42,
        1.14,
        a,
      );
    }
  });

  // Soft fallen violet or golden blossoms beneath the canopy
  for (let i = 0; i < 20; i++) {
    const a = i * 2.399 + rnd() * 0.4;
    const rad = 0.9 + rnd() * 3.4;
    m.petal(petals[i % petals.length], Math.sin(a) * rad, 0.024, Math.cos(a) * rad, 0.11, 0.068, 0.04, a);
  }
}

/**
 * Botanical dispatcher giving THCS Nguyễn Thái Bình authentic Vietnamese schoolyard diversity:
 * - Mature giants (h > 15): ancient Xà Cừ / Phượng Vĩ cổ thụ
 * - Central courtyard shade rows: classic Cây Bàng mixed with blooming Phượng Vĩ corners
 * - Rear library garden & east fence: Bằng Lăng tím, Muồng Hoàng Yến & Phượng Vĩ
 * - Outer perimeter forest rows: natural mixed skyline of Xà Cừ, Bàng, Phượng & Bằng Lăng
 */
export function schoolTree(m: CampusMesh, rnd: () => number, tree: Site & { h: number }) {
  const hash = Math.abs(Math.round(tree.x * 13 + tree.z * 29));
  const perimeter =
    tree.z < grounds.north - 1 || tree.x < grounds.west - 1 || tree.x > grounds.east + 1 || tree.z > 40;

  if (tree.h > 15) {
    // Ancient landmark trees: alternate towering Xà Cừ and grand Phượng Vĩ
    if (tree.z > 10 && tree.x < 0) flamboyantTree(m, rnd, tree);
    else mahoganyTree(m, rnd, tree);
    return;
  }

  if (perimeter) {
    const pick = hash % 6;
    if (pick === 0 || pick === 1) mahoganyTree(m, rnd, tree);
    else if (pick === 2) flamboyantTree(m, rnd, tree);
    else if (pick === 3) blossomTree(m, rnd, tree, hash % 12 === 3);
    else almondTree(m, rnd, tree);
    return;
  }

  // Signature Flagpole flanks & sunlit courtyard corners: iconic Phượng Vĩ đỏ!
  const nearFlagCorners =
    (Math.abs(tree.x) < 9 && Math.abs(tree.z + 4.29) < 1) ||
    (Math.abs(tree.x) > 18 && Math.abs(tree.z - 8.4) < 1.5) ||
    (Math.abs(tree.x) > 14 && Math.abs(tree.z + 31) < 1.5);
  if (nearFlagCorners) {
    flamboyantTree(m, rnd, tree);
    return;
  }

  // Rear courtyard row & east fence line: alternate Bằng Lăng tím, Muồng Hoàng Yến, Phượng & Bàng
  if (tree.z < -70 || tree.x > 29) {
    const pick = hash % 4;
    if (pick === 0) blossomTree(m, rnd, tree, false); // Bằng Lăng tím
    else if (pick === 1) flamboyantTree(m, rnd, tree);
    else if (pick === 2) blossomTree(m, rnd, tree, true); // Muồng Hoàng Yến
    else mahoganyTree(m, rnd, tree);
    return;
  }

  // Inner courtyard rows: mostly beloved Cây Bàng, punctuated by Bằng Lăng & Xà Cừ for genuine variety
  if (hash % 5 === 0) blossomTree(m, rnd, tree, false);
  else if (hash % 7 === 0) mahoganyTree(m, rnd, tree);
  else almondTree(m, rnd, tree);
}
