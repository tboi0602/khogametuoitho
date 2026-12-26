import * as T from "three";
import type { Costume } from "../../../../../logic/look";
import { cream, tint, torso, type Fabric } from "./fabric";

const gold = new T.Color("#ffc94a"),
  coral = new T.Color("#ec415a"),
  ink = new T.Color("#262b4a"),
  mint = new T.Color("#4bf2cd");

// Closed accessories are sewn into the same weighted mesh as the top.
// Keep seams near the waist on both torso bones, even for the backpack.
export function costumeDetails({ loft, panel }: Fabric, theme: Costume, top: T.Color, bottom: T.Color) {
  function bead(color: T.Color, x: number, y: number, z: number, w: number, h: number, d: number) {
    loft(
      torso,
      [
        [y - h, 0.001, 0.001, z, x],
        [y - h * 0.67, w * 0.82, d * 0.82, z, x],
        [y, w, d, z, x],
        [y + h * 0.67, w * 0.82, d * 0.82, z, x],
        [y + h, 0.001, 0.001, z, x],
      ],
      color,
      12,
    );
  }
  function belt(color: T.Color) {
    loft(
      torso,
      [
        [1.035, 0.29, 0.341, 0.055],
        [1.054, 0.31, 0.37, 0.055],
        [1.137, 0.301, 0.368, 0.065],
        [1.15, 0.278, 0.352, 0.065],
      ],
      color,
      28,
    );
  }
  function collar(color: T.Color) {
    loft(
      "chest",
      [
        [1.47, 0.254, 0.239],
        [1.53, 0.328, 0.272],
        [1.595, 0.33, 0.239],
        [1.648, 0.24, 0.199],
        [1.67, 0.16, 0.164],
      ],
      color,
      24,
    );
  }
  function straps(color: T.Color) {
    for (const s of [-1, 1]) {
      const x = 0.148 * s;
      loft(
        torso,
        [
          [1.07, 0.031, 0.024, 0.353, x],
          [1.19, 0.036, 0.022, 0.356, x],
          [1.4, 0.04, 0.024, 0.262, x],
          [1.565, 0.045, 0.025, 0.2, x],
          [1.631, 0.041, 0.022, 0.145, x],
          [1.665, 0.031, 0.013, 0.094, x],
        ],
        color,
        10,
      );
      bead(gold, x, 1.297, 0.338, 0.036, 0.033, 0.023);
    }
  }
  function bow(color: T.Color, y: number, z: number) {
    for (const s of [-1, 1]) {
      loft(
        torso,
        [
          [y - 0.091, 0.024, 0.015, z, s * 0.145],
          [y - 0.065, 0.071, 0.046, z, s * 0.129],
          [y, 0.098, 0.048, z, s * 0.108],
          [y + 0.071, 0.067, 0.047, z, s * 0.127],
          [y + 0.085, 0.023, 0.016, z, s * 0.149],
        ],
        color,
        12,
      );
    }
    bead(tint(color, 0.13), 0, y, z + Math.sign(z) * 0.024, 0.064, 0.062, 0.053);
  }
  switch (theme) {
    case "captain":
      belt(ink);
      bead(gold, 0, 1.093, 0.431, 0.067, 0.052, 0.024);
      for (const s of [-1, 1]) {
        panel(
          [
            [1.154, 0.017, 0.006, 0.41, 0.075 * s],
            [1.34, 0.053, 0.012, 0.326, 0.108 * s],
            [1.475, 0.067, 0.016, 0.24, 0.161 * s],
            [1.593, 0.045, 0.008, 0.19, 0.179 * s],
          ],
          cream,
        );
        bead(gold, 0.302 * s, 1.573, 0, 0.17, 0.071, 0.178);
        for (const [y, z] of [
          [1.207, 0.382],
          [1.321, 0.338],
          [1.441, 0.287],
        ])
          bead(gold, s * 0.066, y, z, 0.024, 0.024, 0.019);
      }
      // Short flared coat tails.
      loft(
        torso,
        [
          [0.812, 0.276, 0.09, -0.206],
          [0.863, 0.295, 0.106, -0.207],
          [1.061, 0.243, 0.09, -0.229],
        ],
        top,
        22,
      );
      loft(
        torso,
        [
          [0.811, 0.278, 0.096, -0.206],
          [0.84, 0.296, 0.109, -0.208],
        ],
        gold,
        22,
      );
      break;
    case "diver":
      straps(ink);
      belt(bottom);
      collar(bottom);
      for (const s of [-1, 1]) {
        const x = 0.105 * s;
        bead(gold, x, 1.315, -0.33, 0.102, 0.304, 0.113);
        for (const y of [1.216, 1.415])
          loft(
            torso,
            [
              [y, 0.108, 0.121, -0.33, x],
              [y + 0.046, 0.108, 0.121, -0.33, x],
            ],
            ink,
            12,
          );
      }
      bead(ink, 0, 1.271, 0.388, 0.106, 0.113, 0.052);
      bead(mint, 0, 1.278, 0.414, 0.077, 0.078, 0.043);
      break;
    case "chef":
      straps(bottom);
      panel(
        [
          [1.009, 0.204, 0.107, 0.404],
          [1.113, 0.218, 0.108, 0.451],
          [1.254, 0.2, 0.09, 0.399],
          [1.421, 0.165, 0.059, 0.314],
        ],
        bottom,
      );
      panel(
        [
          [1.103, 0.04, 0.001, 0.46],
          [1.152, 0.124, 0.032, 0.465],
          [1.212, 0.133, 0.035, 0.441],
        ],
        cream,
      );
      bow(bottom, 1.153, -0.317);
      bow(coral, 1.512, 0.266);
      break;
    case "moon":
      for (const s of [-1, 1]) {
        panel(
          [
            [1.134, 0.038, 0.01, 0.412, 0.093 * s],
            [1.21, 0.046, 0.005, 0.409, 0.04 * s],
            [1.274, 0.047, 0.005, s > 0 ? 0.38 : 0.388, 0.004 * s],
            [1.445, 0.05, 0.008, 0.289, -0.088 * s],
            [1.53, 0.047, 0.007, 0.224, -0.152 * s],
          ],
          s > 0 ? ink : cream,
        );
      }
      belt(gold);
      collar(ink);
      // Scroll on the back, offset to one shoulder.
      loft(
        torso,
        [
          [1.037, 0.084, 0.092, -0.322, 0.159],
          [1.561, 0.084, 0.092, -0.322, 0.159],
        ],
        cream,
        14,
      );
      for (const y of [1.018, 1.245, 1.526]) bead(y === 1.245 ? gold : ink, 0.159, y, -0.322, 0.103, 0.058, 0.109);
      break;
    case "fox":
      belt(bottom);
      collar(gold);
      for (const s of [-1, 1]) {
        loft(
          torso,
          [
            [1.083, 0.014, 0.009, -0.334, s * 0.203],
            [1.198, 0.063, 0.041, -0.319, s * 0.159],
            [1.484, 0.069, 0.04, -0.264, s * 0.078],
            [1.56, 0.043, 0.037, -0.216, s * 0.026],
          ],
          gold,
          12,
        );
      }
      panel(
        [
          [1.152, 0.016, 0.002, 0.43],
          [1.39, 0.137, 0.043, 0.318],
          [1.553, 0.17, 0.04, 0.244],
        ],
        cream,
      );
      bead(new T.Color("#a93a2a"), 0, 1.467, 0.303, 0.073, 0.081, 0.043);
      bead(gold, 0, 1.464, 0.342, 0.039, 0.046, 0.019);
      break;
    case "lotus":
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4,
          x = Math.sin(a),
          z = Math.cos(a);
        loft(
          torso,
          [
            [0.852, 0.009, 0.009, 0.324 * z + 0.028, 0.299 * x],
            [0.937, 0.132, 0.137, 0.272 * z + 0.047, 0.231 * x],
            [1.092, 0.111, 0.115, 0.238 * z + 0.048, 0.207 * x],
          ],
          i % 2 ? top : tint(top, 0.27),
          12,
        );
      }
      belt(bottom);
      bow(bottom, 1.115, -0.35);
      bow(cream, 1.47, 0.277);
      bead(gold, 0, 1.471, 0.352, 0.046, 0.045, 0.029);
      break;
    case "bunny":
      collar(cream);
      belt(ink);
      bead(cream, 0, 1.29, 0.341, 0.202, 0.214, 0.091);
      bead(ink, 0, 1.287, 0.406, 0.133, 0.105, 0.046);
      for (const s of [-1, 1]) {
        bead(mint, s * 0.052, 1.291, 0.446, 0.025, 0.053, 0.014);
        bead(cream, s * 0.34, 1.493, 0, 0.167, 0.14, 0.18);
      }
      bead(ink, 0, 1.304, -0.283, 0.192, 0.227, 0.075);
      for (const y of [1.207, 1.29, 1.373]) bead(mint, 0, y, -0.353, 0.104, 0.019, 0.016);
      break;
    case "school":
      straps(bottom);
      for (const s of [-1, 1]) bead(cream, s * 0.095, 1.546, 0.222, 0.113, 0.083, 0.056);
      bow(coral, 1.45, 0.288);
      for (const [y, z] of [
        [1.158, 0.425],
        [1.29, 0.368],
      ])
        bead(bottom, 0, y, z, 0.023, 0.024, 0.016);
      loft(
        torso,
        [
          [1.016, 0.154, 0.068, -0.29],
          [1.073, 0.226, 0.119, -0.3],
          [1.45, 0.228, 0.124, -0.3],
          [1.517, 0.189, 0.098, -0.29],
          [1.536, 0.025, 0.012, -0.29],
        ],
        bottom,
        16,
      );
      bead(coral, 0, 1.353, -0.404, 0.198, 0.116, 0.034);
      bead(gold, 0, 1.264, -0.435, 0.034, 0.037, 0.023);
  }
}
