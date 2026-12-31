import type { CuteHair } from "../../../../logic/look";
import type { HairBuilder } from "./hair-sculpt";
import type { Cut } from "./natural-hair";

const CUTE_CROWNS: Record<CuteHair, Cut> = {
  // Nam: Fluffy Korean two-block with lower parted bangs and clean tapered nape.
  "Two-block Hàn": {
    fringe: 0.25, temple: -0.14, nape: -0.34, part: 0.22, lift: 0.14, sweep: -0.44,
    ripple: 0.068, fullness: 0.105, quiff: 0.09, curtain: 0.06,
  },
  // Nam: Fluffy soft layered anime-boy crop with cute bouncy volume.
  "Tóc xù cute": {
    fringe: 0.24, temple: -0.22, nape: -0.44, part: -0.12, lift: 0.12, sweep: 0.26,
    ripple: 0.078, fullness: 0.115, curls: 0.05,
  },
  // Nam: Clean sporty lifted front hair with tapered sides.
  "Vuốt năng động": {
    fringe: 0.44, temple: 0.12, nape: -0.18, part: -0.26, lift: 0.14, sweep: 0.56,
    ripple: 0.042, fullness: 0.078, quiff: 0.28,
  },
  // Nữ: Cute bouncy chin-length bob + twin high pigtails with coral-pink ribbons (matching concept sheet!).
  "Hai chùm nơ": {
    fringe: 0.24, temple: -0.72, nape: -0.80, part: 0.06, lift: 0.06, sweep: -0.10,
    ripple: 0.052, fullness: 0.092, bob: true, curtain: 0.05,
  },
  // Nữ: Cute sleek crown with airy wispy bangs + double high space buns + ribbons.
  "Búi Na Tra": {
    fringe: 0.26, temple: -0.28, nape: -0.42, part: 0, lift: 0.08, sweep: 0,
    ripple: 0.042, fullness: 0.078, curtain: 0.06,
  },
  // Nữ: Silky long princess hime-cut hair with airy bangs, straight cheek locks & soft back waves.
  "Mái thưa công chúa": {
    fringe: 0.24, temple: -0.82, nape: -1.18, part: 0, lift: 0.05, sweep: 0,
    ripple: 0.04, fullness: 0.095, waves: 0.22, flare: 0.12,
  },
  // Nữ: Soft parted bangs + adorable long twin braids cascading cleanly with ribbon ties.
  "Tết bím dài": {
    fringe: 0.26, temple: -0.34, nape: -0.58, part: 0.08, lift: 0.10, sweep: -0.14,
    ripple: 0.04, fullness: 0.082, curtain: 0.07,
  },
};

/** Delicate wispy sculpted bangs resting softly across the upper forehead (strictly above eye rays y >= 0.25). */
function wispyBangs(b: HairBuilder) {
  // Center sweet wispy lock + two gentle side forehead locks (keeps x=±0.31, y=0.025 eyes 100% unobstructed!).
  b.plushTube(
    [
      [0.02, 0.94, 0.84],
      [0.0, 0.62, 1.12],
      [-0.03, 0.30, 1.07],
    ],
    [[0.15, 0.09], [0.16, 0.10], [0.05, 0.04]],
    true,
  );
  for (const s of [-1, 1] as const) {
    b.plushTube(
      [
        [s * 0.24, 0.92, 0.82],
        [s * 0.44, 0.66, 1.04],
        [s * 0.54, 0.34, 0.96],
      ],
      [[0.15, 0.09], [0.17, 0.10], [0.05, 0.04]],
      true,
    );
  }
}

/** Soft cheek-framing side locks positioned strictly outside eye rays (|x| >= 0.68). */
function framingLocks(b: HairBuilder, endY: number, flare = 0) {
  for (const s of [-1, 1] as const) {
    b.plushTube(
      [
        [s * 0.78, 0.56, 0.62],
        [s * 0.96, 0.16, 0.66],
        [s * (0.94 + flare * 0.12), endY * 0.55, 0.52],
        [s * (0.86 + flare * 0.22), endY, 0.36],
      ],
      [
        [0.14, 0.1],
        [0.16, 0.12],
        [0.13, 0.1],
        [0.04, 0.04],
      ],
      true,
    );
  }
}

export function addCuteHair(b: HairBuilder, style: CuteHair, freeTop: boolean) {
  b.crown(CUTE_CROWNS[style]);

  switch (style) {
    case "Two-block Hàn":
      // Sculpted soft Korean comma bang curving smoothly across upper forehead (safely above eyes y >= 0.38).
      if (freeTop) {
        b.plushTube(
          [
            [0.36, 0.96, 0.78],
            [0.06, 0.84, 1.12],
            [-0.22, 0.58, 1.09],
            [-0.44, 0.42, 0.96],
          ],
          [
            [0.20, 0.12],
            [0.23, 0.13],
            [0.17, 0.10],
            [0.06, 0.05],
          ],
          true,
        );
        b.plushTube(
          [
            [0.44, 0.90, 0.76],
            [0.64, 0.66, 0.92],
            [0.82, 0.34, 0.80],
          ],
          [
            [0.16, 0.10],
            [0.18, 0.11],
            [0.06, 0.05],
          ],
          true,
        );
      }
      break;

    case "Tóc xù cute":
      if (freeTop) {
        // Adorable bouncy ahoge hair sprout on top!
        b.plushTube(
          [
            [0, 1.18, 0.08],
            [0.14, 1.52, 0.14],
            [0.38, 1.46, 0.20],
          ],
          [
            [0.10, 0.08],
            [0.09, 0.07],
            [0.025, 0.025],
          ],
          false,
        );
        // Fluffy layered front tuft safely above eyes.
        b.plushTube(
          [
            [-0.26, 0.96, 0.80],
            [0.04, 0.80, 1.12],
            [0.32, 0.52, 1.04],
          ],
          [
            [0.18, 0.11],
            [0.20, 0.12],
            [0.06, 0.04],
          ],
          true,
        );
      }
      break;

    case "Vuốt năng động":
      if (freeTop) {
        b.plushTube(
          [
            [-0.36, 0.92, 0.80],
            [0.04, 1.12, 0.98],
            [0.48, 0.88, 0.82],
          ],
          [
            [0.22, 0.14],
            [0.26, 0.16],
            [0.12, 0.09],
          ],
          true,
        );
      }
      break;

    case "Hai chùm nơ":
      // Cute bouncy side twin-tails + prominent coral-pink 3D ribbons + wispy bangs (matches concept turnaround!).
      if (freeTop) wispyBangs(b);
      framingLocks(b, -0.70, -0.14);
      for (const s of [-1, 1] as const) {
        if (freeTop) {
          b.plushTube(
            [
              [s * 0.86, 0.68, -0.10],
              [s * 1.28, 0.54, -0.18],
              [s * 1.44, 0.04, -0.20],
              [s * 1.26, -0.58, -0.14],
            ],
            [
              [0.18, 0.17],
              [0.27, 0.25],
              [0.24, 0.22],
              [0.06, 0.06],
            ],
            false,
          );
          b.ribbonBow(s * 0.96, 0.72, 0.12, 1.02, s, "#f37f8e");
        }
      }
      break;

    case "Búi Na Tra":
      if (freeTop) wispyBangs(b);
      framingLocks(b, -0.56, 0);
      if (freeTop) {
        for (const s of [-1, 1] as const) {
          b.oval(s * 0.82, 0.92, -0.08, 0.36, 0.35, 0.34);
          b.ribbonBow(s * 0.78, 0.68, 0.18, 0.82, s, "#ff93a6");
        }
      }
      break;

    case "Mái thưa công chúa":
      // Crisp straight hime cheek locks + airy wispy bangs framing the face gracefully!
      if (freeTop) wispyBangs(b);
      framingLocks(b, -0.78, -0.08);
      if (freeTop) {
        b.ribbonBow(0.58, 0.86, 0.42, 0.76, 1, "#f78ca2");
      }
      break;

    case "Tết bím dài":
      framingLocks(b, -0.44, 0);
      for (const s of [-1, 1] as const) {
        // Soft sculpted braid beads flowing neatly along the shoulders.
        for (let i = 0; i < 6; i++) {
          const twist = i % 2 ? -1 : 1;
          const by = 0.08 - 0.21 * i;
          const bx = s * (0.98 + 0.04 * twist + i * 0.015);
          const bz = -0.18 + i * 0.035;
          const rad = 0.19 - i * 0.016;
          b.oval(bx, by, bz, rad, rad * 1.15, rad * 0.95, 0.07 * s * twist);
        }
        b.ribbonBow(s * 1.07, -1.06, 0.04, 0.74, s, "#f37f8e");
      }
      break;
  }
}
