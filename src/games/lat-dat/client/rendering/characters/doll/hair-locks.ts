import type { AnimeStyle } from "../../../../logic/look";
import type { HairBuilder } from "./hair-sculpt";

// Only plush, rounded, seamless Meta-Avatar-style secondary volumes (buns, ponytails,
// pigtails, smooth pompadour roll, silky swept bangs). Zero sharp cactus cones or cheek slivers.

export function addAnimeDetails(b: HairBuilder, hero: AnimeStyle, freeTop: boolean) {
  if (hero === "sanji") {
    // One silky, broad, continuous blonde wave sweeping cleanly over the brow & outer temple.
    b.plushTube(
      [
        [-0.45, 0.92, 0.78],
        [0.08, 0.84, 1.12],
        [0.54, 0.62, 1.02],
        [0.86, 0.24, 0.78],
      ],
      [
        [0.24, 0.14],
        [0.28, 0.16],
        [0.22, 0.13],
        [0.08, 0.05],
      ],
      true,
    );
    return;
  }
  if (hero === "sasuke" && freeTop) {
    // Smooth cohesive swept-back anime ducktail silhouette behind the head (strictly z < -0.5).
    b.plushTube(
      [
        [0, 0.52, -0.94],
        [0, 0.68, -1.26],
        [0, 0.88, -1.42],
      ],
      [
        [0.42, 0.24],
        [0.34, 0.19],
        [0.08, 0.06],
      ],
      false,
    );
    for (const s of [-1, 1]) {
      b.plushTube(
        [
          [s * 0.42, 0.28, -0.88],
          [s * 0.74, 0.34, -1.16],
          [s * 0.92, 0.44, -1.32],
        ],
        [
          [0.28, 0.18],
          [0.22, 0.14],
          [0.06, 0.05],
        ],
        false,
      );
    }
  }
}

export function addModernDetails(b: HairBuilder, style: number, freeTop: boolean) {
  switch (style) {
    case 2: // Búi cao — plush smooth high top-knot bun clearly centered on top
      if (freeTop) {
        b.oval(0, 1.3, -0.1, 0.44, 0.4, 0.42, 0.02);
        b.oval(0, 1.06, -0.1, 0.34, 0.14, 0.34, 0);
      }
      break;

    case 4: // Mái 7/3 — one cohesive glossy swept comma-bang wave smoothly curving above the brow
      if (freeTop) {
        b.plushTube(
          [
            [0.54, 0.94, 0.72],
            [0.14, 0.92, 1.1],
            [-0.26, 0.72, 1.08],
            [-0.56, 0.46, 0.94],
          ],
          [
            [0.26, 0.15],
            [0.3, 0.17],
            [0.22, 0.13],
            [0.07, 0.05],
          ],
          true,
        );
      }
      break;

    case 5: // Hai chùm — two cute smooth bouncy low pigtails draping softly beside the neck (zero cheek clipping!)
      for (const s of [-1, 1]) {
        b.oval(s * 1.02, 0.08, -0.18, 0.22, 0.22, 0.22);
        b.plushTube(
          [
            [s * 1.04, 0.06, -0.18],
            [s * 1.24, -0.26, -0.22],
            [s * 1.22, -0.66, -0.2],
            [s * 1.06, -0.96, -0.12],
          ],
          [
            [0.18, 0.18],
            [0.26, 0.24],
            [0.22, 0.2],
            [0.07, 0.07],
          ],
          false,
        );
      }
      break;

    case 7: // Búi đôi — two plush, smooth, symmetrical high space buns (zero face slivers!)
      if (freeTop) {
        for (const s of [-1, 1]) {
          b.oval(s * 0.88, 0.9, -0.08, 0.4, 0.39, 0.38);
        }
      }
      break;

    case 15: // Đuôi ngựa (Facebook Avatar High Ponytail!) — elevated glossy S-curved ponytail peeking gently to the side
      if (freeTop) {
        b.oval(0.12, 0.94, -0.86, 0.25, 0.23, 0.23);
        b.plushTube(
          [
            [0.12, 0.94, -0.86],
            [0.42, 1.04, -1.26],
            [0.74, 0.3, -1.26],
            [0.76, -0.62, -0.92],
          ],
          [
            [0.22, 0.2],
            [0.36, 0.32],
            [0.34, 0.28],
            [0.1, 0.09],
          ],
          false,
        );
      }
      break;

    case 16: // Mái bay (Facebook Avatar Symmetrical Curtain Bangs!) — two soft arched framing curtain waves
      for (const s of [-1, 1]) {
        b.plushTube(
          [
            [s * 0.08, 0.96, 0.88],
            [s * 0.48, 0.84, 1.04],
            [s * 0.92, 0.46, 0.82],
            [s * 1.08, -0.14, 0.44],
          ],
          [
            [0.22, 0.13],
            [0.26, 0.15],
            [0.22, 0.13],
            [0.09, 0.06],
          ],
          true,
        );
      }
      break;
    case 20: // Bob mái bằng — adorable airy wispy bangs & cheek framing locks (safely above eye rays!)
      if (freeTop) {
        b.plushTube(
          [
            [0.02, 0.94, 0.84],
            [0, 0.62, 1.12],
            [-0.02, 0.30, 1.07],
          ],
          [[0.16, 0.09], [0.18, 0.10], [0.06, 0.04]],
          true,
        );
        for (const s of [-1, 1] as const) {
          b.plushTube(
            [
              [s * 0.24, 0.92, 0.82],
              [s * 0.44, 0.65, 1.04],
              [s * 0.56, 0.34, 0.96],
            ],
            [[0.15, 0.09], [0.17, 0.10], [0.05, 0.04]],
            true,
          );
        }
      }
      break;
  }
}
