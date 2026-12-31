import * as T from "three";
import { HIP_X, SIDE } from "../../../../../logic/ragdoll/anatomy";
import { torso, type Fabric, type Row } from "./fabric";
import { sleeve, TORSO_SHAPE } from "./shirt";
import { trousers } from "./trousers";

const WHITE_JACKET = new T.Color("#fafcff");
const WHITE_HEM = new T.Color("#e8eef6");
const WHITE_PANTS = new T.Color("#f6f8fc");
const RED_TRIM = new T.Color("#cf1e2e");
const GOLD_BUTTON = new T.Color("#f5c542");

/** Samples the front surface Z of `TORSO_SHAPE` at any height `y` in bind space. */
function torsoFrontZ(y: number): number {
  for (let i = 1; i < TORSO_SHAPE.length; i++) {
    const a = TORSO_SHAPE[i - 1];
    const b = TORSO_SHAPE[i];
    if (y <= b[0] || i === TORSO_SHAPE.length - 1) {
      const t = T.MathUtils.clamp((y - a[0]) / Math.max(1e-4, b[0] - a[0]), 0, 1);
      const za = (a[3] ?? 0) + a[2];
      const zb = (b[3] ?? 0) + b[2];
      return za + (zb - za) * t;
    }
  }
  return 0.3;
}

/**
 * Authentic Vietnamese Đội Nghi Lễ parade uniform (THCS Nguyễn Thái Bình):
 * - Crisp pure-white long-sleeve ceremonial jacket with crimson Mandarin stand collar
 * - 5 bold horizontal crimson frog-button chest braids with gold center studs
 * - Crimson shoulder epaulets & red wrist cuff trim
 * - Crisp pure-white full-length tailored trousers with thin crimson outer leg stripe & black parade shoes
 */
export function ceremonyUniform(f: Fabric, skin: T.Color) {
  // 1. Crisp pure-white full-length trousers + black parade shoes (`cut = 6`)
  trousers(f, WHITE_PANTS, RED_TRIM, 6, skin);

  // Subtle crimson ceremonial outer leg stripe along both trouser legs
  for (const side of ["L", "R"] as const) {
    const sign = SIDE[side];
    const shin = `shin${side}` as const;
    const stripeX = sign * (HIP_X + 0.145);
    f.loft(
      shin,
      [
        [0.16, 0.008, 0.015, 0, stripeX - sign * 0.012],
        [0.21, 0.011, 0.019, 0, stripeX - sign * 0.004],
        [0.41, 0.011, 0.019, 0, stripeX],
        [0.47, 0.010, 0.017, 0, stripeX - sign * 0.006],
      ],
      RED_TRIM,
      8,
    );
  }

  // 2. Crisp pure-white long-sleeve parade jacket (lean segment counts for smooth 13-NPC FPS!)
  f.loft(torso, TORSO_SHAPE, WHITE_JACKET, 20);
  f.loft(
    torso,
    [
      [1.015, 0.221, 0.265, 0.048],
      [0.994, 0.274, 0.336, 0.048],
      [1.004, 0.295, 0.346, 0.048],
      [1.048, 0.297, 0.354, 0.056],
      [1.062, 0.287, 0.349, 0.055],
    ],
    WHITE_HEM,
    20,
  );

  // Long white sleeves with vivid crimson wrist cuffs
  for (const side of ["L", "R"] as const) {
    sleeve(f, side, WHITE_JACKET, true, RED_TRIM, WHITE_JACKET);
  }

  // 3. Vivid crimson Mandarin stand collar encircling the neck cleanly
  f.loft(
    "chest",
    [
      [1.618, 0.216, 0.184],
      [1.648, 0.214, 0.184],
      [1.682, 0.182, 0.162],
      [1.692, 0.146, 0.132],
      [1.682, 0.092, 0.084],
    ],
    RED_TRIM,
    18,
  );

  // 4. Crimson ceremonial shoulder epaulets hugging both shoulder slopes
  for (const sign of [-1, 1]) {
    f.loft(
      "chest",
      [
        [1.565, 0.045, 0.048, 0.005, sign * 0.305],
        [1.592, 0.068, 0.062, 0.005, sign * 0.265],
        [1.622, 0.072, 0.060, 0.005, sign * 0.222],
        [1.642, 0.048, 0.044, 0.005, sign * 0.190],
        [1.648, 0.006, 0.006, 0.005, sign * 0.182],
      ],
      RED_TRIM,
      10,
    );
  }

  // 5. Five bold horizontal crimson frog-button chest braids (`5 vạch đỏ ngang ngực`) + gold center studs
  const barHeights = [1.53, 1.44, 1.35, 1.26, 1.17];
  const barHalfH = 0.013;
  const barHalfW = 0.108;
  for (const y of barHeights) {
    const zBot = torsoFrontZ(y - barHalfH) + 0.018;
    const zMid = torsoFrontZ(y) + 0.022;
    const zTop = torsoFrontZ(y + barHalfH) + 0.018;
    const rows: Row[] = [
      [y - barHalfH, barHalfW, 0.022, zBot],
      [y, barHalfW, 0.022, zMid],
      [y + barHalfH, barHalfW, 0.022, zTop],
    ];
    f.panel(rows, RED_TRIM);

    // Small gleaming gold center button on each horizontal braid
    const zb = torsoFrontZ(y) + 0.028;
    f.loft(
      torso,
      [
        [y - 0.014, 0.001, 0.001, zb],
        [y - 0.008, 0.015, 0.012, zb + 0.002],
        [y + 0.008, 0.015, 0.012, zb],
        [y + 0.014, 0.001, 0.001, zb - 0.003],
      ],
      GOLD_BUTTON,
      10,
    );
  }
}
