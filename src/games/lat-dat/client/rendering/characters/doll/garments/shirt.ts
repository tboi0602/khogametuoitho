import * as T from "three";
import { adventureTop, animeTop, cuteTop, festivalTop, NO_SHIRT, shirtTheme } from "../../../../../logic/look";
import { adventureShirt } from "./adventure-shirt";
import { animeShirt } from "./anime-shirt";
import { costumeDetails } from "./costume-details";
import { cuteShirt } from "./cute-tops";
import { festivalShirt } from "./festival-shirt";
import { BIND_PARTS, PART_INDEX } from "../../../../../logic/ragdoll/anatomy";
import { cream, tint, torso, type Fabric, type Row } from "./fabric";

export const TORSO_SHAPE: Row[] = [
  [1.005, 0.273, 0.316, 0.045],
  [1.07, 0.29, 0.352, 0.057],
  [1.15, 0.282, 0.353, 0.065],
  [1.28, 0.268, 0.316, 0.045],
  [1.395, 0.268, 0.277, 0.021],
  [1.49, 0.309, 0.25, 0.006],
  [1.55, 0.367, 0.217],
  [1.598, 0.323, 0.201],
  [1.64, 0.226, 0.169],
  [1.657, 0.123, 0.112],
];

const shape = TORSO_SHAPE;

export function sleeve({ loft }: Fabric, side: "L" | "R", color: T.Color, long: boolean, trim: T.Color, shoulder = color) {
  const upper = `upperArm${side}` as const,
    lower = `lowerArm${side}` as const;
  const x = BIND_PARTS[PART_INDEX[upper]].at[0];
  const rim = long ? 1.024 : 1.357;
  if (long)
    loft(
      lower,
      [
        [rim, 0.105, 0.105, 0, x],
        [1.11, 0.112, 0.112, 0, x],
        [1.265, 0.120, 0.120, 0, x],
        [1.292, 0.120, 0.120, 0, x],
        [1.318, 0.110, 0.110, 0, x],
        [1.344, 0.082, 0.082, 0, x],
        [1.362, 0.01, 0.01, 0, x],
      ],
      color,
      18,
    );
  loft(
    upper,
    [
      ...(long
        ? ([
            [1.216, 0.001, 0.001, 0, x],
            [1.236, 0.086, 0.086, 0, x],
            [1.262, 0.114, 0.114, 0, x],
            [1.290, 0.121, 0.121, 0, x],
          ] as Row[])
        : []),
      [1.357, 0.122, 0.12, 0, x],
      [1.473, 0.128, 0.14, 0, x],
      [1.53, 0.125, 0.149, 0, x * 0.97],
      [1.577, 0.102, 0.115, 0, x * 0.905],
      [1.605, 0.054, 0.062, 0, x * 0.85],
      [1.61, 0.001, 0.001, 0, x * 0.83],
    ],
    shoulder,
    18,
  );
  const cuff = long ? lower : upper,
    radius = long ? 0.112 : 0.131;
  loft(
    cuff,
    [
      [rim + 0.005, 0.076, 0.076, 0, x],
      [rim - 0.006, radius - 0.012, radius - 0.012, 0, x],
      [rim, radius, radius, 0, x],
      [rim + 0.031, radius + 0.001, radius + 0.002, 0, x],
      [rim + 0.04, radius - 0.011, radius - 0.008, 0, x],
    ],
    trim,
    18,
  );
}

function overalls({ panel, loft }: Fabric, color: T.Color) {
  // Bib and a raised pouch with folded edging.
  panel(
    [
      [1.02, 0.205, 0.104, 0.395],
      [1.11, 0.193, 0.093, 0.437],
      [1.155, 0.18, 0.082, 0.435],
      [1.285, 0.166, 0.069, 0.378],
      [1.406, 0.159, 0.052, 0.316],
      [1.43, 0.147, 0.044, 0.302],
    ],
    color,
  );
  panel(
    [
      [1.145, 0.03, 0.001, 0.444],
      [1.178, 0.096, 0.021, 0.435],
      [1.288, 0.096, 0.02, 0.397],
    ],
    tint(color, -0.16),
  );
  panel(
    [
      [1.27, 0.099, 0.021, 0.409],
      [1.294, 0.099, 0.021, 0.399],
    ],
    tint(color, 0.2),
  );
  for (const side of [-1, 1]) {
    const x = 0.121 * side;
    // Closed, flattened strap sections pass over the shoulder to the back.
    const front: Row[] = [
      [1.37, 0.035, 0.014, 0.301, x],
      [1.405, 0.037, 0.016, 0.286, x],
      [1.49, 0.034, 0.017, 0.246, x],
      [1.55, 0.034, 0.018, 0.218, x],
      [1.619, 0.034, 0.017, 0.179, x],
      [1.654, 0.034, 0.018, 0.14, x],
    ];
    loft(torso, front, color, 12);
    loft(
      torso,
      [
        [1.019, 0.038, 0.017, -0.26, x],
        [1.07, 0.038, 0.018, -0.278, x],
        [1.15, 0.038, 0.018, -0.272, x],
        [1.28, 0.036, 0.018, -0.257, x],
        [1.43, 0.036, 0.018, -0.23, x],
        [1.57, 0.034, 0.018, -0.213, x],
        [1.646, 0.034, 0.018, -0.14, x],
      ],
      color,
      12,
    );
    loft(
      "chest",
      [
        [1.64, 0.033, 0.14, 0, x],
        [1.66, 0.036, 0.165, 0, x],
        [1.678, 0.028, 0.134, 0, x],
        [1.686, 0.001, 0.001, 0, x],
      ],
      color,
      14,
    );
    loft(
      "chest",
      [
        [1.37, 0.001, 0.001, 0.312, x],
        [1.38, 0.022, 0.015, 0.31, x],
        [1.397, 0.022, 0.015, 0.305, x],
        [1.407, 0.001, 0.001, 0.3, x],
      ],
      new T.Color("#ffcb62"),
      12,
    );
  }
}

export function shirt(f: Fabric, outfit: number, shirt: T.Color, pants: T.Color, skin: T.Color) {
  if (outfit === NO_SHIRT) return;
  const cute = cuteTop(outfit);
  if (cute) return cuteShirt(f, cute, shirt, pants, shape, sleeve);
  const festival = festivalTop(outfit);
  if (festival) return festivalShirt(f, festival, shirt, shape, sleeve);
  const design = adventureTop(outfit);
  if (design) return adventureShirt(f, design, shirt, shape, sleeve);
  const { loft, panel } = f;
  const anime = animeTop(outfit);
  if (anime) {
    if (anime === "luffy") {
      animeShirt(f, anime, shirt, skin, shape);
      return;
    }
    const long = anime === "sanji" || anime === "naruto";
    loft(torso, shape, shirt, 32);
    for (const side of ["L", "R"] as const) {
      sleeve(f, side, shirt, long, anime === "sakura" ? cream : shirt);
    }
    animeShirt(f, anime, shirt, skin, shape);
    return;
  }
  const theme = shirtTheme(outfit);
  const jacket = outfit === 3,
    jersey = outfit === 5;
  const color = jersey ? cream : shirt;
  loft(torso, shape, color, 32);
  const trim = jersey ? shirt : jacket ? tint(shirt, -0.34) : tint(shirt, -0.14);
  loft(
    torso,
    [
      [1.015, 0.221, 0.265, 0.048],
      [0.994, 0.274, 0.336, 0.048],
      [1.004, 0.295, 0.346, 0.048],
      [1.052, 0.297, 0.354, 0.056],
      [1.064, 0.287, 0.349, 0.055],
    ],
    trim,
    32,
  );
  loft(
    "chest",
    [
      [1.624, 0.189, 0.164],
      [1.65, 0.207, 0.181],
      [1.676, 0.168, 0.151],
      [1.673, 0.088, 0.077],
    ],
    trim,
    28,
  );
  const long = jacket || theme === "captain" || theme === "moon" || theme === "diver" || theme === "bunny";
  const cuff = theme === "captain" ? new T.Color("#ffc94a") : jersey || theme ? cream : trim;
  for (const side of ["L", "R"] as const) sleeve(f, side, shirt, long, cuff);
  if (theme) costumeDetails(f, theme, shirt, pants);
  if (outfit === 1) overalls(f, pants);
  if (outfit === 4) {
    for (const [i, j] of [
      [1, 2],
      [3, 4],
      [5, 6],
    ]) {
      const row = (k: number): Row => {
        const [y, w, d, z] = shape[k];
        return [y, w + 0.004, d + 0.004, z];
      };
      loft(torso, [row(i), row(j)], cream, 32);
    }
  }
  if (jacket || jersey) {
    const w = jersey ? 0.023 : 0.015;
    panel(
      shape.map(([y, , , z], i) => [y, w, 0.002, (z ?? 0) + shape[i][2] + (i === 0 ? 0.044 : 0.012)]),
      jersey ? shirt : cream,
    );
    for (const [y, z] of jersey
      ? [
          [1.136, 0.434],
          [1.28, 0.381],
          [1.421, 0.309],
          [1.545, 0.243],
        ]
      : [[1.497, 0.272]]) {
      loft(
        torso,
        [
          [y - 0.017, 0.001, 0.001, z],
          [y - 0.01, 0.016, 0.011, z],
          [y + 0.01, 0.016, 0.011, z - 0.006],
          [y + 0.018, 0.001, 0.001, z - 0.01],
        ],
        jersey ? cream : new T.Color("#fac059"),
        10,
      );
    }
  }
}
