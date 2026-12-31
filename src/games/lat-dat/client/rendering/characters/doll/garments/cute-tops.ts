import * as T from "three";
import type { CuteTop } from "../../../../../logic/look";
import { BIND_PARTS, PART_INDEX } from "../../../../../logic/ragdoll/anatomy";
import { cream, tint, torso, type Fabric, type Row } from "./fabric";

type Sleeve = (f: Fabric, side: "L" | "R", color: T.Color, long: boolean, trim: T.Color, shoulder?: T.Color) => void;

const white = new T.Color("#fffdf8");
const coral = new T.Color("#f07c8c");
const navy = new T.Color("#29395a");
const gold = new T.Color("#ffd470");

function bead(f: Fabric, color: T.Color, x: number, y: number, z: number, w: number, h: number, d: number) {
  f.loft(
    torso,
    [
      [y - h, 0.001, 0.001, z, x],
      [y - h * 0.65, w * 0.84, d * 0.84, z, x],
      [y, w, d, z, x],
      [y + h * 0.65, w * 0.84, d * 0.84, z, x],
      [y + h, 0.001, 0.001, z, x],
    ],
    color,
    12,
  );
}

/** Cute 3D chest ribbon bow with twin loops, center knot, and twin dangling tails. */
function ribbonBow(f: Fabric, color: T.Color, y: number, z: number, scale = 1) {
  for (const s of [-1, 1] as const) {
    // Wing loop.
    f.loft(
      torso,
      [
        [y - 0.055 * scale, 0.015 * scale, 0.012 * scale, z, s * 0.092 * scale],
        [y - 0.036 * scale, 0.050 * scale, 0.032 * scale, z + 0.004, s * 0.078 * scale],
        [y, 0.064 * scale, 0.036 * scale, z + 0.008, s * 0.066 * scale],
        [y + 0.038 * scale, 0.048 * scale, 0.031 * scale, z + 0.004, s * 0.078 * scale],
        [y + 0.054 * scale, 0.014 * scale, 0.012 * scale, z, s * 0.092 * scale],
      ],
      color,
      10,
    );
    // Dangling ribbon tail.
    f.panel(
      [
        [y - 0.145 * scale, 0.028 * scale, 0.005, z + 0.022, s * 0.048 * scale],
        [y - 0.082 * scale, 0.025 * scale, 0.004, z + 0.026, s * 0.036 * scale],
        [y - 0.012 * scale, 0.018 * scale, 0.003, z + 0.022, s * 0.018 * scale],
      ],
      tint(color, -0.06),
    );
  }
  bead(f, tint(color, 0.12), 0, y, z + 0.022, 0.038 * scale, 0.036 * scale, 0.030 * scale);
}

/** Cozy resting hoodie hood + front drawstrings + kangaroo pocket. */
function hoodieDetails(f: Fabric, color: T.Color, bunnyEars: boolean) {
  const rib = tint(color, -0.14);
  const pocket = tint(color, -0.06);
  // Soft ribbed hem band.
  f.loft(
    torso,
    [
      [1.012, 0.228, 0.272, 0.048],
      [0.992, 0.278, 0.340, 0.048],
      [1.005, 0.298, 0.352, 0.050],
      [1.062, 0.300, 0.358, 0.056],
      [1.074, 0.290, 0.352, 0.055],
    ],
    rib,
    32,
  );
  // Cozy folded hood collar resting smoothly around neck & back.
  f.loft(
    "chest",
    [
      [1.505, 0.275, 0.242, -0.028],
      [1.568, 0.332, 0.278, -0.036],
      [1.648, 0.308, 0.268, -0.024],
      [1.692, 0.226, 0.208, -0.008],
      [1.702, 0.132, 0.124, 0],
    ],
    tint(color, 0.05),
    28,
  );
  // Soft back hood fold drape.
  f.loft(
    torso,
    [
      [1.335, 0.155, 0.065, -0.258],
      [1.415, 0.245, 0.105, -0.248],
      [1.525, 0.262, 0.118, -0.215],
      [1.605, 0.210, 0.102, -0.168],
      [1.645, 0.085, 0.045, -0.140],
    ],
    color,
    20,
  );
  // Optional adorable floppy bunny ears peeking out behind the hood!
  if (bunnyEars) {
    const inner = cream;
    for (const s of [-1, 1] as const) {
      f.loft(
        torso,
        [
          [1.235, 0.012, 0.008, -0.320, s * 0.145],
          [1.285, 0.056, 0.032, -0.328, s * 0.138],
          [1.395, 0.062, 0.036, -0.318, s * 0.122],
          [1.510, 0.050, 0.034, -0.285, s * 0.095],
          [1.585, 0.026, 0.022, -0.242, s * 0.072],
        ],
        tint(color, 0.08),
        12,
      );
      f.panel(
        [
          [1.285, 0.028, 0.004, -0.356, s * 0.138],
          [1.395, 0.034, 0.005, -0.352, s * 0.122],
          [1.495, 0.024, 0.004, -0.316, s * 0.098],
        ],
        inner,
      );
    }
  }
  // Kangaroo pouch pocket on front tummy.
  f.panel(
    [
      [1.088, 0.188, 0.068, 0.428],
      [1.158, 0.182, 0.064, 0.432],
      [1.242, 0.132, 0.044, 0.398],
    ],
    pocket,
  );
  f.panel(
    [
      [1.234, 0.134, 0.044, 0.404],
      [1.250, 0.132, 0.044, 0.396],
    ],
    rib,
  );
  // Twin clean white drawstrings + rounded aglets.
  for (const s of [-1, 1] as const) {
    const x = s * 0.068;
    f.loft(
      torso,
      [
        [1.318, 0.014, 0.012, 0.342, x],
        [1.428, 0.013, 0.012, 0.296, x * 0.96],
        [1.545, 0.013, 0.012, 0.246, x * 0.88],
        [1.622, 0.013, 0.011, 0.202, x * 0.78],
      ],
      white,
      8,
    );
    bead(f, tint(color, -0.22), x, 1.310, 0.346, 0.018, 0.022, 0.016);
  }
}

/** Cute slightly puffed short sleeves for princess dress. */
function puffSleeve(f: Fabric, side: "L" | "R", color: T.Color, trim: T.Color) {
  const upper = `upperArm${side}` as const;
  const x = BIND_PARTS[PART_INDEX[upper]].at[0];
  f.loft(
    upper,
    [
      [1.348, 0.088, 0.088, 0, x],
      [1.365, 0.138, 0.138, 0, x],
      [1.448, 0.162, 0.165, 0, x],
      [1.530, 0.155, 0.162, 0, x * 0.96],
      [1.585, 0.114, 0.122, 0, x * 0.89],
      [1.612, 0.01, 0.01, 0, x * 0.83],
    ],
    color,
    18,
  );
  f.loft(
    upper,
    [
      [1.342, 0.092, 0.092, 0, x],
      [1.356, 0.146, 0.146, 0, x],
      [1.384, 0.148, 0.148, 0, x],
    ],
    trim,
    18,
  );
}

/** Builds all 7 brand-new cute Nam & Nữ tops. */
export function cuteShirt(
  f: Fabric,
  style: CuteTop,
  color: T.Color,
  bottom: T.Color,
  shape: Row[],
  sleeve: Sleeve,
) {
  switch (style) {
    case "sailorBow": {
      // Cream/custom sailor blouse with navy collar, crisp white trim, and coral ribbon bow (matches turnaround sample!).
      const collarColor = bottom.clone().lerp(navy, 0.55);
      f.loft(torso, shape, color, 32);
      // Clean straight blouse bottom hem.
      f.loft(
        torso,
        [
          [1.005, 0.236, 0.278, 0.048],
          [0.994, 0.282, 0.340, 0.048],
          [1.032, 0.292, 0.350, 0.052],
        ],
        tint(color, -0.06),
        32,
      );
      for (const side of ["L", "R"] as const) {
        sleeve(f, side, color, false, collarColor);
      }
      // Square sailor collar flap draping on back + over shoulders.
      f.loft(
        "chest",
        [
          [1.522, 0.295, 0.254],
          [1.576, 0.352, 0.270],
          [1.632, 0.288, 0.228],
          [1.672, 0.184, 0.165],
        ],
        collarColor,
        28,
      );
      f.loft(
        torso,
        [
          [1.268, 0.226, 0.036, -0.256],
          [1.345, 0.238, 0.042, -0.244],
          [1.462, 0.252, 0.048, -0.214],
          [1.568, 0.254, 0.054, -0.172],
        ],
        collarColor,
        16,
      );
      // Crisp white stripe accent along the bottom edge of the back sailor flap.
      f.loft(
        torso,
        [
          [1.276, 0.230, 0.040, -0.260],
          [1.300, 0.233, 0.042, -0.256],
        ],
        white,
        16,
      );
      // Front sailor V-collar lapels + crisp white inner triangle.
      for (const s of [-1, 1] as const) {
        f.panel(
          [
            [1.385, 0.018, 0.004, 0.336, s * 0.018],
            [1.482, 0.058, 0.016, 0.284, s * 0.095],
            [1.588, 0.072, 0.022, 0.226, s * 0.145],
            [1.646, 0.048, 0.014, 0.178, s * 0.118],
          ],
          collarColor,
        );
        // White sailor V-stripe inside each lapel.
        f.panel(
          [
            [1.402, 0.008, 0.002, 0.334, s * 0.028],
            [1.505, 0.010, 0.003, 0.282, s * 0.098],
            [1.595, 0.010, 0.003, 0.228, s * 0.136],
          ],
          white,
        );
      }
      // Signature coral-pink chest ribbon bow!
      ribbonBow(f, coral, 1.388, 0.344, 1.15);
      break;
    }

    case "bunnyHoodie": {
      f.loft(torso, shape, color, 32);
      const cuff = tint(color, -0.14);
      for (const side of ["L", "R"] as const) sleeve(f, side, color, true, cuff);
      hoodieDetails(f, color, true);
      break;
    }

    case "streetHoodie": {
      f.loft(torso, shape, color, 32);
      const cuff = tint(color, -0.2);
      for (const side of ["L", "R"] as const) sleeve(f, side, color, true, cuff);
      hoodieDetails(f, color, false);
      // Clean subtle sporty chest bar accent.
      f.panel(
        [
          [1.418, 0.125, 0.032, 0.312],
          [1.452, 0.124, 0.032, 0.296],
        ],
        white,
      );
      break;
    }

    case "cardigan": {
      // Preppy school cardigan over crisp white collared shirt + bow!
      f.loft(torso, shape, color, 32);
      const trim = tint(color, -0.18);
      for (const side of ["L", "R"] as const) sleeve(f, side, color, true, trim);
      // Ribbed bottom hem.
      f.loft(
        torso,
        [
          [1.005, 0.232, 0.275, 0.048],
          [0.994, 0.284, 0.344, 0.048],
          [1.052, 0.296, 0.354, 0.056],
        ],
        trim,
        32,
      );
      // White inner dress-shirt V-chest.
      f.panel(
        [
          [1.248, 0.014, 0.002, 0.398],
          [1.382, 0.095, 0.024, 0.338],
          [1.505, 0.145, 0.038, 0.276],
          [1.615, 0.135, 0.030, 0.214],
        ],
        white,
      );
      // Crisp shirt collar points + cardigan V trim + front buttons.
      for (const s of [-1, 1] as const) {
        bead(f, white, s * 0.092, 1.568, 0.216, 0.088, 0.064, 0.044);
        f.panel(
          [
            [1.045, 0.022, 0.004, 0.422, s * 0.018],
            [1.245, 0.024, 0.005, 0.402, s * 0.024],
            [1.415, 0.024, 0.006, 0.320, s * 0.102],
            [1.568, 0.024, 0.006, 0.238, s * 0.150],
          ],
          trim,
        );
      }
      for (const [y, z] of [[1.092, 0.426], [1.182, 0.418], [1.268, 0.392]]) {
        bead(f, cream, 0, y, z, 0.018, 0.018, 0.014);
      }
      ribbonBow(f, coral, 1.468, 0.295, 0.92);
      break;
    }

    case "princess": {
      // Sweet ruffled princess bodice + lace collar + puff sleeves + waist sash!
      f.loft(torso, shape, color, 32);
      for (const side of ["L", "R"] as const) puffSleeve(f, side, color, white);
      // Scalloped cream lace collar around the shoulders.
      f.loft(
        "chest",
        [
          [1.515, 0.312, 0.270],
          [1.572, 0.348, 0.282],
          [1.628, 0.278, 0.235],
          [1.668, 0.172, 0.158],
        ],
        white,
        28,
      );
      // Sweet cream chest bib & twin little pearl buttons.
      f.panel(
        [
          [1.18, 0.095, 0.022, 0.415],
          [1.36, 0.112, 0.028, 0.340],
          [1.52, 0.118, 0.028, 0.264],
        ],
        cream,
      );
      for (const [y, z] of [[1.26, 0.388], [1.38, 0.336]]) {
        bead(f, gold, 0, y, z, 0.018, 0.018, 0.014);
      }
      // Waist sash + front/back ribbon bows!
      f.loft(
        torso,
        [
          [1.015, 0.292, 0.348, 0.052],
          [1.088, 0.302, 0.362, 0.058],
          [1.115, 0.292, 0.354, 0.058],
        ],
        tint(color, -0.22),
        32,
      );
      ribbonBow(f, tint(color, -0.28), 1.482, 0.288, 0.96);
      break;
    }

    case "varsity": {
      // Handsome streetwear Varsity Bomber Jacket (matches male concept render!).
      const sleeveCream = new T.Color("#f5f0e4");
      f.loft(torso, shape, color, 32);
      // Cream long sleeves + striped varsity cuffs.
      for (const side of ["L", "R"] as const) {
        sleeve(f, side, sleeveCream, true, color);
        const lower = `lowerArm${side}` as const;
        const x = BIND_PARTS[PART_INDEX[lower]].at[0];
        // Crisp white stripe right in the middle of the ribbed cuff!
        f.loft(
          lower,
          [
            [1.036, 0.116, 0.116, 0, x],
            [1.048, 0.116, 0.116, 0, x],
          ],
          white,
          18,
        );
      }
      // Striped varsity hem (jacket color + white stripe).
      f.loft(
        torso,
        [
          [1.002, 0.242, 0.285, 0.048],
          [0.992, 0.284, 0.344, 0.048],
          [1.058, 0.300, 0.358, 0.056],
          [1.068, 0.290, 0.352, 0.055],
        ],
        tint(color, -0.20),
        32,
      );
      f.loft(
        torso,
        [
          [1.018, 0.301, 0.358, 0.052],
          [1.034, 0.302, 0.360, 0.053],
        ],
        white,
        32,
      );
      // Striped standing varsity collar.
      f.loft(
        "chest",
        [
          [1.590, 0.245, 0.215],
          [1.648, 0.252, 0.220],
          [1.692, 0.205, 0.180],
          [1.698, 0.125, 0.112],
        ],
        tint(color, -0.18),
        28,
      );
      f.loft(
        "chest",
        [
          [1.635, 0.256, 0.224],
          [1.652, 0.254, 0.222],
        ],
        white,
        28,
      );
      // Clean white inner T-shirt peeking down the open front center!
      f.panel(
        shape.map(([y, , d, z = 0]) => [y, 0.068, 0.012, z + d + 0.008]),
        white,
      );
      // Twin button plackets + crisp white varsity snap buttons + slanted cream welt pockets!
      for (const s of [-1, 1] as const) {
        f.panel(
          [
            [1.045, 0.024, 0.004, 0.415, s * 0.088],
            [1.225, 0.024, 0.004, 0.400, s * 0.088],
            [1.415, 0.024, 0.004, 0.320, s * 0.088],
            [1.575, 0.024, 0.004, 0.248, s * 0.088],
          ],
          tint(color, 0.08),
        );
        for (const [y, z] of [[1.115, 0.416], [1.245, 0.394], [1.375, 0.336], [1.500, 0.278]]) {
          bead(f, white, s * 0.088, y, z, 0.016, 0.016, 0.012);
        }
        // Slanted cream pocket welt trim on lower sides.
        f.panel(
          [
            [1.115, 0.018, 0.004, 0.352, s * 0.215],
            [1.205, 0.018, 0.004, 0.352, s * 0.172],
          ],
          sleeveCream,
        );
      }
      break;
    }

    case "vestShirt": {
      // Preppy male knit V-neck sweater vest over white collared shirt + neat tie!
      f.loft(torso, shape, color, 32);
      const rib = tint(color, -0.2);
      for (const side of ["L", "R"] as const) sleeve(f, side, white, true, tint(white, -0.1));
      // Ribbed bottom band of sweater vest.
      f.loft(
        torso,
        [
          [1.005, 0.236, 0.278, 0.048],
          [0.994, 0.284, 0.344, 0.048],
          [1.055, 0.296, 0.354, 0.056],
        ],
        rib,
        32,
      );
      // White dress shirt V-neck inset + crisp shirt collar.
      f.panel(
        [
          [1.345, 0.012, 0.002, 0.354],
          [1.465, 0.105, 0.026, 0.292],
          [1.595, 0.148, 0.036, 0.224],
          [1.648, 0.125, 0.026, 0.188],
        ],
        white,
      );
      for (const s of [-1, 1] as const) {
        bead(f, white, s * 0.098, 1.576, 0.214, 0.092, 0.068, 0.046);
        // Clean V-neck knit border stripes.
        f.panel(
          [
            [1.348, 0.016, 0.004, 0.356, s * 0.014],
            [1.472, 0.018, 0.005, 0.294, s * 0.106],
            [1.595, 0.018, 0.005, 0.228, s * 0.152],
          ],
          cream,
        );
      }
      // Neat schoolboy necktie.
      const tie = bottom.clone().lerp(coral, 0.35);
      f.panel(
        [
          [1.320, 0.004, 0, 0.368],
          [1.375, 0.036, 0.006, 0.344],
          [1.495, 0.022, 0.004, 0.288],
          [1.575, 0.028, 0.004, 0.246],
        ],
        tie,
      );
      bead(f, tint(tie, 0.1), 0, 1.578, 0.242, 0.034, 0.030, 0.022);
      break;
    }
  }
}
