import * as T from "three";
import type { FestivalTop } from "../../../../../logic/festival-pieces";
import { BIND_PARTS, PART_INDEX } from "../../../../../logic/ragdoll/anatomy";
import { applique, type Applique } from "./applique";
import { cream, tint, torso, type Fabric, type Row } from "./fabric";
import { riders } from "../rider-marks";
import { workShirt } from "./work-shirt";
import { storyShirt } from "./story-shirt";

const gold = new T.Color("#ffce35"),
  red = new T.Color("#db1632"),
  jade = new T.Color("#09836a");
const navy = new T.Color("#273853");
type Sleeve = (f: Fabric, side: "L" | "R", color: T.Color, long: boolean, trim: T.Color, shoulder?: T.Color) => void;

function blossoms(front: Applique, color: T.Color) {
  front.ribbon(jade, [
    [1.035, -0.2, 0.009],
    [1.18, -0.145, 0.009],
    [1.28, -0.14, 0.008],
    [1.4, -0.03, 0.008],
  ]);
  for (const [x, y, r] of [
    [-0.134, 1.235, 0.059],
    [-0.06, 1.365, 0.041],
    [0.119, 1.48, 0.049],
  ]) {
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 0.4;
      front.oval(color, x - r * 0.6 * Math.sin(a), y + r * 0.6 * Math.cos(a), r * 0.36, r * 0.55, 0.021, 0, a);
    }
    front.oval(gold, x, y, r * 0.25, r * 0.25, 0.034);
  }
  for (const [x, y] of [
    [-0.12, 1.13],
    [-0.155, 1.33],
    [0.154, 1.43],
  ])
    front.oval(jade, x, y, 0.018, 0.04, 0.021, 0, -0.85);
}

function scarf(f: Fabric, front: Applique, back: Applique, check: boolean) {
  const cloth = check ? cream : red;
  f.loft(
    "chest",
    [
      [1.57, 0.214, 0.201],
      [1.61, 0.268, 0.226],
      [1.66, 0.22, 0.196],
      [1.678, 0.123, 0.12],
    ],
    cloth,
    28,
  );
  if (check) {
    for (let j = 0; j < 3; j++)
      f.loft(
        "chest",
        [
          [1.594 + j * 0.024, 0.265 - 0.012 * j, 0.227 - 0.006 * j],
          [1.607 + j * 0.024, 0.27 - 0.013 * j, 0.232 - 0.008 * j],
        ],
        navy,
        28,
      );
    for (const s of [-1, 1]) {
      const x = s * 0.133,
        low = s < 0 ? 1.183 : 1.293;
      front.ribbon(
        cloth,
        [
          [low, x, 0.052],
          [1.433, x, 0.048],
          [1.625, s * 0.168, 0.064],
        ],
        0.026,
      );
      for (let y = low + 0.026; y < 1.59; y += 0.047) {
        const cx = x + s * Math.max(0, y - 1.433) * 0.18;
        front.ribbon(
          navy,
          [
            [y, cx, 0.051],
            [y + 0.022, cx, 0.051],
          ],
          0.037,
        );
      }
      for (const stripe of [-0.024, 0.024])
        front.ribbon(
          navy,
          [
            [low, x + stripe, 0.009],
            [1.433, x + stripe, 0.009],
            [1.614, s * 0.166 + stripe, 0.009],
          ],
          0.042,
        );
    }
  } else {
    back.ribbon(red, [
      [1.345, 0, 0.002],
      [1.58, 0, 0.198],
      [1.615, 0, 0.164],
    ]);
    for (const s of [-1, 1]) {
      front.ribbon(
        red,
        [
          [1.23, s * 0.095, 0.002],
          [1.295, s * 0.052, 0.044],
          [1.48, 0, 0.039],
          [1.616, s * 0.145, 0.06],
        ],
        0.023,
      );
    }
    front.oval(tint(red, -0.21), 0, 1.466, 0.045, 0.041, 0.036);
  }
}

export function festivalShirt(f: Fabric, style: FestivalTop, top: T.Color, profile: Row[], sleeve: Sleeve) {
  const front = applique(f, profile),
    back = applique(f, profile, true);
  const short = ["melon", "star", "football", "coffee", "bread", "forest", "tam"].includes(style);
  const apron = style === "coffee" || style === "bread";
  const rider = style === "grab" || style === "be" || style === "sm" ? riders[style] : undefined;
  const base = apron ? cream : top;
  const dark = tint(top, -0.25);
  const trim = rider
    ? new T.Color(rider.trim)
    : style === "star" || style === "football" || style === "tet"
      ? gold
      : style === "pupil"
        ? cream
        : style === "glass" || style === "snow" || style === "hood" || style === "moon"
          ? cream
          : dark;
  f.loft(torso, profile, base, 32);
  f.loft(
    torso,
    [
      [1.017, 0.23, 0.282, 0.05],
      [0.993, 0.282, 0.343, 0.047],
      [1.01, 0.295, 0.352, 0.054],
      [1.052, 0.297, 0.36, 0.057],
      [1.064, 0.284, 0.348, 0.056],
    ],
    rider || style === "army" ? trim : base,
    32,
  );
  f.loft(
    "chest",
    [
      [1.61, 0.198, 0.18],
      [1.645, 0.222, 0.195],
      [1.675, 0.181, 0.162],
      [1.671, 0.096, 0.084],
    ],
    trim,
    28,
  );
  for (const side of ["L", "R"] as const) {
    const upper = `upperArm${side}` as const,
      x = BIND_PARTS[PART_INDEX[upper]].at[0];
    sleeve(f, side, base, !short, trim, style === "be" ? trim : base);
    // Carry the navy yoke past the elbow seam before switching to yellow.
    if (style === "be") {
      f.loft(
        `lowerArm${side}`,
        [
          [1.18, 0.118, 0.118, 0, x],
          [1.254, 0.123, 0.123, 0, x],
          [1.296, 0.122, 0.121, 0, x],
          [1.325, 0.096, 0.096, 0, x],
          [1.347, 0.005, 0.005, 0, x],
        ],
        trim,
        18,
      );
    }
    if (rider || style === "fire" || style === "football" || style === "frog" || style === "army") {
      const stripe =
        style === "fire"
          ? new T.Color("#ebf83d")
          : style === "army"
            ? red
            : style === "frog" || style === "football"
              ? gold
              : cream;
      f.loft(
        upper,
        [
          [1.408, 0.131, 0.134, 0, x],
          [1.454, 0.134, 0.143, 0, x],
        ],
        stripe,
        18,
      );
      if (rider || style === "fire")
        f.loft(
          upper,
          [
            [1.47, 0.134, 0.145, 0, x],
            [1.486, 0.133, 0.15, 0, x],
          ],
          stripe,
          18,
        );
    } else if (style === "snow" || style === "glass") {
      f.loft(
        upper,
        [
          [1.352, 0.117, 0.122, 0, x],
          [1.386, 0.145, 0.15, 0, x],
          [1.48, 0.164, 0.169, 0, x],
          [1.563, 0.139, 0.153, 0, x * 0.96],
          [1.619, 0.072, 0.085, 0, x * 0.91],
          [1.63, 0.001, 0.001, 0, x * 0.89],
        ],
        cream,
        20,
      );
    }
  }
  switch (style) {
    case "baba":
      front.ribbon(dark, [
        [1.026, 0, 0.014],
        [1.625, 0, 0.014],
      ]);
      for (const y of [1.092, 1.207, 1.322, 1.437, 1.552]) front.oval(cream, 0, y, 0.016);
      for (const s of [-1, 1])
        front.ribbon(tint(top, 0.12), [
          [1.058, 0.141 * s, 0.052],
          [1.158, 0.141 * s, 0.066],
        ]);
      return scarf(f, front, back, true);
    case "pupil":
      return scarf(f, front, back, false);
    case "silk":
    case "tet":
      front.ribbon(trim, [
        [1.046, 0.197, 0.008],
        [1.456, 0.188, 0.009],
        [1.615, -0.03, 0.012],
      ]);
      for (const y of [1.145, 1.29, 1.439]) front.oval(gold, 0.18, y, 0.016);
      return blossoms(front, style === "tet" ? gold : cream);
    case "four":
    case "tam":
      front.ribbon(style === "four" ? red : cream, [
        [1.02, 0, 0.055],
        [1.31, 0, 0.139],
        [1.56, 0, 0.145],
        [1.63, 0, 0.042],
      ]);
      blossoms(front, style === "four" ? gold : top);
      for (const s of [-1, 1])
        front.ribbon(
          dark,
          [
            [1.02, 0.061 * s, 0.024],
            [1.31, 0.15 * s, 0.023],
            [1.57, 0.17 * s, 0.024],
            [1.629, 0.121 * s, 0.027],
          ],
          0.027,
        );
      return;
    case "star":
      front.oval(gold, 0, 1.331, 0.201, 0.188, 0.017, 5);
      return;
    case "football":
      front.oval(gold, 0.129, 1.49, 0.054, 0.054, 0.021, 5);
      front.text("ten", cream, 0, 1.296, 0.222);
      back.text("ten", cream, 0, 1.342, 0.325);
      return;
    case "melon":
      for (const [r, color, y] of [
        [0.17, jade, 1.385],
        [0.147, cream, 1.385],
        [0.131, red, 1.386],
      ] as const) {
        front.ribbon(
          color,
          Array.from({ length: 9 }, (_, i) => [y - r * (1 - i / 8), 0, r * Math.sqrt(1 - (1 - i / 8) ** 2)]),
          0.019 + (0.17 - r) * 0.54,
        );
      }
      for (const x of [-0.075, 0, 0.075]) front.oval(navy, x, 1.304 + Math.abs(x) * 0.57, 0.009, 0.018, 0.055);
      return;
    case "grab":
    case "be":
    case "sm":
    case "coffee":
    case "bread":
    case "fire":
    case "doctor":
    case "army":
      return workShirt(f, style, top, trim, front, back);
    default:
      return storyShirt(f, style, top, front, back);
  }
}
