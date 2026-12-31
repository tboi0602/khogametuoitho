import * as T from "three";
import type { AnimeStyle } from "../../../../../logic/look";
import { BIND_PARTS, PART_INDEX } from "../../../../../logic/ragdoll/anatomy";
import { cream, tint, torso, type Fabric, type Row } from "./fabric";

const ink = new T.Color("#161e36"),
  navy = new T.Color("#182f59"),
  white = new T.Color("#f4f2ef"),
  gold = new T.Color("#ffc75b");
const sides = ["L", "R"] as const;

// Follow the rounded stomach at an offset from the shirt, including when
// the pelvis and chest twist in opposite directions.
function placket(f: Fabric, shape: Row[], width: number, color: T.Color) {
  f.panel(
    shape.map(([y, , d, z = 0]) => [y, width, 0.001, z + d + 0.009]),
    color,
  );
}

function sash(f: Fabric, color: T.Color) {
  f.loft(
    torso,
    [
      [0.996, 0.278, 0.322, 0.042],
      [1.013, 0.299, 0.352, 0.057],
      [1.083, 0.312, 0.366, 0.062],
      [1.149, 0.305, 0.374, 0.065],
      [1.153, 0.297, 0.365, 0.065],
    ],
    color,
    32,
  );
}

function button(f: Fabric, x: number, y: number, z: number, r: number, color: T.Color) {
  f.loft(
    torso,
    [
      [y - r, 0.001, 0.001, z, x],
      [y - r * 0.57, r, 0.011, z, x],
      [y + r * 0.54, r, 0.014, z - 0.007, x],
      [y + r, 0.001, 0.001, z - 0.014, x],
    ],
    color,
    10,
  );
}

function suit(f: Fabric, top: T.Color) {
  const blue = new T.Color("#5676ae");
  f.panel(
    [
      [1.249, 0.004, 0, 0.397],
      [1.359, 0.087, 0.021, 0.344],
      [1.49, 0.154, 0.045, 0.278],
      [1.592, 0.159, 0.033, 0.223],
      [1.643, 0.114, 0.021, 0.185],
    ],
    blue,
  );
  for (const sign of [-1, 1]) {
    // Lapels and narrow vertical stripes on the dress shirt.
    const lapel = tint(top, 0.036);
    f.panel(
      [
        [1.198, 0.012, 0.001, 0.41, sign * 0.014],
        [1.374, 0.054, 0.014, 0.318, sign * 0.12],
        [1.5, 0.083, 0.035, 0.253, sign * 0.173],
        [1.535, 0.036, 0.017, 0.227, sign * 0.161],
        [1.569, 0.081, 0.027, 0.21, sign * 0.191],
        [1.635, 0.054, 0.013, 0.173, sign * 0.149],
      ],
      lapel,
    );
    for (const x of [0.053, 0.095]) {
      f.panel(
        [
          [1.359 + x, 0.006, 0, 0.321 - (x - 0.053) * 0.64, sign * x * 0.62],
          [1.492, 0.006, 0, 0.279 - x * x * 1.4, sign * x],
          [1.6, 0.006, 0, 0.226 - x * x * 1.15, sign * x],
        ],
        navy,
      );
    }
    for (const [y, z] of [
      [1.095, 0.394],
      [1.205, 0.378],
      [1.319, 0.326],
    ])
      button(f, sign * 0.122, y, z, 0.022, gold);
  }
  f.panel(
    [
      [1.299, 0.001, 0, 0.38],
      [1.353, 0.042, 0.007, 0.352],
      [1.476, 0.023, 0.004, 0.298],
      [1.562, 0.031, 0.004, 0.255],
    ],
    ink,
  );
  f.loft(
    "chest",
    [
      [1.533, 0.02, 0.013, 0.266],
      [1.59, 0.053, 0.031, 0.236],
      [1.613, 0.038, 0.024, 0.218],
    ],
    ink,
    12,
  );
}

function zipJacket(f: Fabric, shape: Row[], top: T.Color) {
  f.loft(
    "chest",
    [
      [1.448, 0.284, 0.266, 0.012],
      [1.497, 0.325, 0.26, 0.008],
      [1.553, 0.376, 0.229],
      [1.611, 0.31, 0.21],
      [1.66, 0.202, 0.157],
    ],
    navy,
    32,
  );
  for (const side of sides) {
    const upper = `upperArm${side}` as const;
    const x = BIND_PARTS[PART_INDEX[upper]].at[0];
    f.loft(
      upper,
      [
        [1.408, 0.131, 0.141, 0, x],
        [1.486, 0.137, 0.149, 0, x],
        [1.562, 0.126, 0.162, 0, x * 0.933],
        [1.603, 0.099, 0.114, 0, x * 0.874],
        [1.621, 0.01, 0.01, 0, x * 0.825],
      ],
      navy,
      18,
    );
  }
  f.loft(
    torso,
    [
      [0.976, 0.273, 0.306, 0.045],
      [0.993, 0.293, 0.341, 0.045],
      [1.063, 0.302, 0.357, 0.058],
      [1.068, 0.289, 0.35, 0.056],
    ],
    navy,
    32,
  );
  placket(f, shape, 0.02, tint(top, -0.65));
  placket(
    f,
    shape.map(([y, w, d, z = 0]) => [y, w, d + 0.004, z]),
    0.008,
    cream,
  );
  // Ribbed standing collar, inset lining, and the short zipper at the throat.
  f.loft(
    "chest",
    [
      [1.501, 0.261, 0.242],
      [1.539, 0.325, 0.269],
      [1.69, 0.326, 0.289],
      [1.716, 0.314, 0.279],
      [1.724, 0.17, 0.147],
    ],
    cream,
    32,
  );
  for (let i = 0; i < 28; i++) {
    const a = (i * Math.PI) / 14;
    const x = 0.312 * Math.sin(a),
      z = 0.271 * Math.cos(a);
    f.loft(
      "chest",
      [
        [1.511, 0.015, 0.011, z * 0.904, x * 0.948],
        [1.554, 0.036, 0.03, z * 0.96, x],
        [1.692, 0.035, 0.031, z, x],
        [1.722, 0.008, 0.007, z * 0.963, x * 0.966],
      ],
      white,
      9,
    );
  }
  f.panel(
    [
      [1.449, 0.042, 0.002, 0.31],
      [1.587, 0.045, 0.004, 0.313],
      [1.722, 0.046, 0.004, 0.31],
    ],
    top,
  );
  f.panel(
    [
      [1.444, 0.008, 0, 0.313],
      [1.72, 0.008, 0, 0.315],
    ],
    ink,
  );
  button(f, 0, 1.51, 0.324, 0.018, cream);
}

function tunic(f: Fabric, shape: Row[], top: T.Color) {
  const dark = tint(top, -0.45);
  placket(f, shape, 0.009, white);
  f.loft(
    "chest",
    [
      [1.531, 0.23, 0.211],
      [1.576, 0.263, 0.237],
      [1.691, 0.219, 0.187],
      [1.7, 0.158, 0.135],
    ],
    dark,
    24,
  );
  // The hem is open down the front and wraps behind the thighs.
  f.wrap(
    [
      [0.594, 0.446, 0.354, 0.01, 0.74],
      [0.804, 0.39, 0.343, 0.026, 0.48],
      [0.945, 0.327, 0.349, 0.045, 0.19],
      [1.04, 0.294, 0.343, 0.064, 0.033],
    ],
    top,
  );
  f.wrap(
    [
      [0.57, 0.45, 0.364, 0.01, 0.711],
      [0.612, 0.449, 0.362, 0.011, 0.714],
    ],
    white,
  );
  for (const s of [-1, 1]) {
    f.panel(
      [
        [0.58, 0.016, 0.004, 0.29, 0.299 * s],
        [0.813, 0.014, 0.004, 0.34, 0.173 * s],
        [0.954, 0.013, 0.003, 0.402, 0.057 * s],
        [1.052, 0.01, 0.003, 0.41, 0.01 * s],
      ],
      white,
    );
  }
}

export function animeShirt(f: Fabric, style: AnimeStyle, top: T.Color, skin: T.Color, shape: Row[]) {
  switch (style) {
    case "luffy": {
      // End the wrap at the armpits. The two separate straps run over
      // the shoulders, leaving both armholes completely open.
      f.wrap(
        [
          [1.014, 0.238, 0.29, 0.046, 0.514],
          [1.006, 0.287, 0.364, 0.055, 0.514],
          [1.105, 0.281, 0.356, 0.065, 0.536],
          [1.207, 0.267, 0.343, 0.062, 0.558],
          [1.311, 0.264, 0.314, 0.036, 0.543],
          [1.365, 0.26, 0.301, 0.017, 0.525],
          [1.408, 0.249, 0.286, 0.012, 0.523],
          [1.409, 0.214, 0.221, 0.012, 0.523],
        ],
        top,
        0.074,
      );
      for (const s of [-1, 1]) {
        f.loft(
          torso,
          [
            [1.345, 0.062, 0.042, 0.212, 0.168 * s],
            [1.405, 0.070, 0.056, 0.202, 0.170 * s],
            [1.485, 0.076, 0.052, 0.18, 0.164 * s],
            [1.566, 0.076, 0.050, 0.164, 0.162 * s],
            [1.622, 0.070, 0.052, 0.135, 0.155 * s],
            [1.653, 0.052, 0.062, 0.096, 0.148 * s],
          ],
          top,
          16,
        );
        f.loft(
          "chest",
          [
            [1.574, 0.056, 0.148, 0, 0.156 * s],
            [1.624, 0.074, 0.188, 0, 0.154 * s],
            [1.662, 0.054, 0.132, 0, 0.140 * s],
            [1.679, 0.010, 0.040, 0, 0.124 * s],
          ],
          top,
          18,
        );
      }
      f.loft(
        torso,
        [
          [1.323, 0.238, 0.116, -0.155],
          [1.416, 0.244, 0.113, -0.17],
          [1.545, 0.26, 0.114, -0.151],
          [1.604, 0.247, 0.13, -0.102],
          [1.651, 0.176, 0.102, -0.089],
        ],
        top,
        24,
      );
      for (const [y, z] of [
        [1.082, 0.33],
        [1.194, 0.327],
        [1.282, 0.273],
        [1.391, 0.248],
      ])
        button(f, -0.188, y, z, 0.018, gold);
      break;
    }
    case "zoro": {
      const green = new T.Color("#2b7843");
      sash(f, green);
      for (const y of [1.039, 1.084, 1.126])
        f.loft(
          torso,
          [
            [y, 0.314, 0.371, 0.063],
            [y + 0.01, 0.313, 0.372, 0.063],
          ],
          tint(green, -0.34),
          32,
        );
      f.panel(
        [
          [1.336, 0.02, 0.001, 0.35],
          [1.498, 0.063, 0.009, 0.267],
          [1.602, 0.183, 0.042, 0.215],
          [1.64, 0.14, 0.015, 0.177],
        ],
        skin,
      );
      for (const [y, z] of [
        [1.273, 0.381],
        [1.341, 0.353],
        [1.417, 0.306],
      ])
        button(f, -0.04, y, z, 0.015, new T.Color("#71472b"));
      break;
    }
    case "sanji":
      suit(f, top);
      break;
    case "naruto":
      zipJacket(f, shape, top);
      break;
    case "sasuke":
      f.loft(
        "chest",
        [
          [1.41, 0.214, 0.288],
          [1.455, 0.316, 0.309],
          [1.54, 0.326, 0.312],
          [1.693, 0.34, 0.317],
          [1.722, 0.332, 0.304],
          [1.706, 0.264, 0.238],
        ],
        top,
        32,
      );
      f.panel(
        [
          [1.416, 0.001, 0, 0.306, -0.127],
          [1.472, 0.032, 0.009, 0.342, -0.076],
          [1.595, 0.04, 0.008, 0.32, 0.113],
          [1.669, 0.029, 0.009, 0.211, 0.267],
        ],
        tint(top, -0.49),
      );
      for (const side of sides) {
        const lower = `lowerArm${side}` as const;
        const x = BIND_PARTS[PART_INDEX[lower]].at[0];
        f.loft(
          lower,
          [
            [0.973, 0.105, 0.102, 0, x],
            [1.103, 0.117, 0.119, 0, x],
            [1.223, 0.123, 0.12, 0, x],
            [1.252, 0.115, 0.114, 0, x],
          ],
          white,
          16,
        );
        for (const y of [0.959, 1.215])
          f.loft(
            lower,
            [
              [y, 0.128, 0.127, 0, x],
              [y + 0.041, 0.126, 0.127, 0, x],
            ],
            navy,
            16,
          );
      }
      break;
    case "sakura":
      tunic(f, shape, top);
      break;
  }
}
