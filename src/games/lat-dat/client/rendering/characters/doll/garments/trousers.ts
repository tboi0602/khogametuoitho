import * as T from "three";
import { HIP_X, SIDE } from "../../../../../logic/ragdoll/anatomy";
import { cream, spine, tint, type Fabric, type Row } from "./fabric";
import { pantsBase } from "./pants-base";
import { adventureCut, cuteCut, festivalCut, NO_PANTS } from "../../../../../logic/look";
import { adventureLegs } from "./adventure-legs";
import { cuteLegs } from "./cute-bottoms";
import { festivalLayers } from "./festival-layers";

/** Radial scaling factor for thighs, calves, cuffs and footwear (preserves cute chibi width at LEG_SCALE). */
const LEG_GIRTH = 1.0;

export function trousers(f: Fabric, denim: T.Color, accent: T.Color, cut: number, skin: T.Color) {
  if (cut === NO_PANTS) return adventureLegs(f, null, skin, skin);
  const cute = cuteCut(cut);
  if (cute) return cuteLegs(f, cute, denim, accent, skin);
  const design = adventureCut(cut);
  if (design) return adventureLegs(f, design, denim, skin);
  const layer = festivalCut(cut);
  if (layer) {
    // Reuse the same tailored trousers, boots and sandals as the existing cuts.
    const base = layer === "summer" ? 5 : layer === "silk" ? 6 : layer === "rescue" ? 1 : 0;
    const lining = layer === "bell" || layer === "gown" ? cream : denim;
    classicLegs(f, lining, accent, base, skin, layer === "summer");
    return festivalLayers(f, layer, denim, accent);
  }
  classicLegs(f, denim, accent, cut, skin);
}

function classicLegs(f: Fabric, denim: T.Color, accent: T.Color, cut: number, skin: T.Color, summer = false) {
  const { loft } = f;
  const slim = (rows: Row[]): Row[] =>
    rows.map(([y, w, d, z = 0, rx = 0]) => [y, w * LEG_GIRTH, d * LEG_GIRTH, z * LEG_GIRTH, rx]);
  const boot = cut === 1,
    shorts = cut === 2,
    wraps = cut === 3,
    armor = cut === 4;
  const cuffed = cut === 5,
    tailored = cut === 6,
    jumpsuit = cut === 7,
    ninja = cut === 8 || cut === 9;
  const bare = cuffed || ninja;
  const sandals = new T.Color("#1b3050");
  const calf = bare ? skin : boot ? new T.Color("#493246") : shorts ? cream : wraps ? tint(denim, -0.48) : denim;
  const hem = bare ? (cuffed ? skin : sandals) : tint(calf, -0.2),
    seam = tint(denim, 0.14);

  // Single seamless waist-to-hip-to-thigh mesh (no flat shelf or hanging crotch bulge).
  const wideLegs = (cuffed || jumpsuit || (ninja && cut !== 9)) ? 0.009 : 0;
  pantsBase(f, denim, wideLegs);

  if (cuffed && !summer) {
    // Smooth waist sash hugging outside the continuous waist contour (clears bare skin completely).
    loft(
      spine,
      [
        [0.946, 0.264, 0.296, 0.039],
        [0.978, 0.272, 0.328, 0.046],
        [1.022, 0.27, 0.336, 0.053],
        [1.048, 0.258, 0.326, 0.054],
      ],
      tint(denim, -0.2),
      28,
    );
    loft(
      spine,
      [
        [0.981, 0.02, 0.009, 0.376],
        [1.017, 0.022, 0.015, 0.388],
        [1.032, 0.003, 0.001, 0.384],
      ],
      new T.Color("#ffc85c"),
      12,
    );
  }
  for (const side of ["L", "R"] as const) {
    const x = SIDE[side] * HIP_X,
      shin = `shin${side}` as const,
      thigh = `thigh${side}` as const,
      shoe = `shoe${side}` as const;
    const legLoft = (part: typeof thigh | typeof shin | typeof shoe, rows: Row[], color: T.Color, seg: number) =>
      loft(part, slim(rows), color, seg);
    if (cuffed || ninja || jumpsuit) {
      if (cuffed)
        legLoft(
          thigh,
          [
            [0.355, 0.137, 0.142, 0, x],
            [0.36, 0.175, 0.184, 0, x],
            [0.437, 0.175, 0.184, 0, x],
            [0.45, 0.158, 0.166, 0, x],
          ],
          summer ? tint(denim, 0.21) : cream,
          18,
        );
      if (!cuffed && side === "R") {
        const band = cut === 8 ? 0.176 : 0.168;
        legLoft(
          thigh,
          [
            [0.506, band, 0.18, 0, x],
            [0.624, band, 0.186, 0, x],
          ],
          cream,
          18,
        );
        legLoft(
          thigh,
          [
            [0.542, band + 0.002, 0.185, 0, x],
            [0.597, band + 0.002, 0.191, 0, x],
          ],
          sandals,
          18,
        );
        const pouch = x + SIDE[side] * 0.162 * LEG_GIRTH;
        legLoft(
          thigh,
          [
            [0.414, 0.028, 0.075, 0, pouch],
            [0.433, 0.051, 0.109, 0, pouch],
            [0.637, 0.055, 0.11, 0, pouch],
            [0.65, 0.021, 0.081, 0, pouch],
          ],
          sandals,
          12,
        );
      }
    }
    if (shorts || wraps) {
      legLoft(
        thigh,
        [
          [0.376, 0.126, 0.138, 0, x],
          [0.392, 0.162, 0.162, 0, x],
          [0.458, 0.177, 0.177, 0, x],
          [0.596, wraps ? 0.184 : 0.16, 0.175, 0, x],
          [0.69, 0.15, 0.164, 0, x],
        ],
        denim,
        16,
      );
      legLoft(
        thigh,
        [
          [0.397, 0.164, 0.168, 0, x],
          [0.421, 0.171, 0.175, 0, x],
        ],
        shorts ? seam : accent,
        16,
      );
    }
    legLoft(
      shin,
      [
        [0.15, 0.11, 0.13, 0, x],
        [0.2, 0.138, 0.14, 0, x],
        [0.406, 0.144, 0.147, 0, x],
        [0.457, 0.142, 0.145, 0, x],
        [0.503, 0.113, 0.121, 0, x],
        [0.55, 0.01, 0.01, 0, x],
      ],
      calf,
      16,
    );
    legLoft(
      shin,
      [
        [0.142, 0.11, 0.104, 0, x],
        [0.148, 0.149, 0.154, 0, x],
        [0.2, 0.152, 0.154, 0, x],
        [0.214, 0.136, 0.139, 0, x],
      ],
      hem,
      16,
    );
    legLoft(
      shin,
      [
        [0.18, 0.154, 0.156, 0, x],
        [0.195, 0.154, 0.156, 0, x],
      ],
      cut >= 5 ? hem : shorts ? accent : seam,
      16,
    );
    if (boot || shorts || wraps) {
      const band = boot ? new T.Color("#ffcb54") : wraps ? cream : accent;
      for (const y of boot ? [0.344] : wraps ? [0.224, 0.285, 0.346] : [0.307, 0.357]) {
        legLoft(
          shin,
          [
            [y, 0.148, 0.151, 0, x],
            [y + (boot ? 0.061 : 0.031), 0.154, 0.157, 0, x],
          ],
          band,
          16,
        );
      }
    }
    if (armor) {
      legLoft(
        shin,
        [
          [0.244, 0.07, 0.03, 0.132, x],
          [0.276, 0.126, 0.063, 0.126, x],
          [0.399, 0.132, 0.069, 0.13, x],
          [0.451, 0.092, 0.056, 0.121, x],
          [0.461, 0.01, 0.012, 0.12, x],
        ],
        accent,
        12,
      );
      legLoft(
        shin,
        [
          [0.328, 0.074, 0.013, 0.192, x],
          [0.358, 0.074, 0.013, 0.192, x],
        ],
        cream,
        10,
      );
    }
    legLoft(
      shoe,
      [
        [0.032, 0.14, 0.184, 0.045, x],
        [0.063, 0.147, 0.189, 0.045, x],
        [0.114, 0.142, 0.181, 0.041, x],
        [0.148, 0.125, 0.142, 0.015, x],
        [0.193, 0.113, 0.12, 0, x],
      ],
      tailored
        ? new T.Color("#131624")
        : ninja || jumpsuit
          ? sandals
          : cuffed
            ? skin
            : boot
              ? calf
              : tint(accent, -0.52),
      16,
    );
    legLoft(
      shoe,
      [
        [0.003, 0.001, 0.001, 0.04, x],
        [0.006, 0.136, 0.183, 0.044, x],
        [0.016, 0.154, 0.2, 0.044, x],
        [0.051, 0.154, 0.2, 0.044, x],
        [0.062, 0.142, 0.184, 0.044, x],
      ],
      cuffed ? new T.Color("#9a552b") : cut >= 6 ? new T.Color("#101826") : cream,
      16,
    );
    if (cuffed)
      legLoft(
        shoe,
        [
          [0.092, 0.153, 0.197, 0.051, x],
          [0.137, 0.142, 0.168, 0.033, x],
        ],
        summer ? accent : new T.Color("#58302b"),
        16,
      );
  }
}
