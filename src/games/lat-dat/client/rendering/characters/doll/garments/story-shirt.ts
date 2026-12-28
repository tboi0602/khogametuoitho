import * as T from "three";
import type { Applique } from "./applique";
import { cream, tint, torso, type Fabric } from "./fabric";

const gold = new T.Color("#ffd674"),
  rose = new T.Color("#e91d41"),
  jade = new T.Color("#32936f");
type Tale = "snow" | "glass" | "hood" | "frog" | "witch" | "forest" | "moon";

export function storyShirt(f: Fabric, style: Tale, top: T.Color, front: Applique, back: Applique) {
  const trim = tint(top, -0.3);
  if (style === "frog") {
    for (const y of [1.203, 1.32, 1.437]) {
      front.ribbon(gold, [
        [y - 0.012, 0, 0.14],
        [y + 0.012, 0, 0.14],
      ]);
      for (const s of [-1, 1]) front.oval(gold, 0.139 * s, y, 0.03, 0.03, 0.031);
    }
    front.oval(cream, 0, 1.572, 0.094, 0.071);
    front.oval(rose, 0, 1.557, 0.044, 0.043, 0.042);
  } else if (style === "forest") {
    for (const layer of [front, back]) {
      const s = layer === front ? 1 : -1;
      layer.ribbon(new T.Color("#783e24"), [
        [1.048, -s * 0.19, 0.052],
        [1.62, s * 0.181, 0.075],
      ]);
      for (let i = 0; i < 5; i++) {
        layer.oval(i % 2 ? jade : trim, s * (-0.1 + i * 0.061), 1.209 + i * 0.091, 0.047, 0.08, 0.033, 0, s * 0.72);
      }
    }
    front.oval(gold, 0.083, 1.46, 0.052, 0.052, 0.047);
  } else if (style === "hood" || style === "witch") {
    f.loft(
      "chest",
      [
        [1.476, 0.27, 0.253],
        [1.505, 0.345, 0.269],
        [1.57, 0.379, 0.236],
        [1.645, 0.281, 0.202],
        [1.675, 0.154, 0.139],
      ],
      top,
      30,
    );
    f.loft(
      "chest",
      [
        [1.489, 0.331, 0.269],
        [1.51, 0.351, 0.275],
      ],
      style === "hood" ? cream : gold,
      30,
    );
    front.ribbon(style === "hood" ? cream : trim, [
      [1.028, 0, 0.175],
      [1.329, 0, 0.101],
      [1.501, 0, 0.048],
    ]);
    for (const s of [-1, 1]) {
      front.oval(trim, s * 0.068, 1.492, 0.07, 0.045, 0.052, 0, s * 0.47);
      front.ribbon(
        trim,
        [
          [1.32, 0.1 * s, 0.035],
          [1.495, 0, 0.024],
        ],
        0.027,
      );
    }
    front.oval(gold, 0, 1.493, 0.044, 0.044, 0.076);
    if (style === "witch") {
      for (const layer of [front, back])
        for (const [x, y, r] of [
          [0, 1.255, 0.085],
          [-0.128, 1.16, 0.037],
          [0.139, 1.34, 0.032],
        ])
          layer.oval(gold, x, y, r, r, 0.029, 5);
    }
  } else {
    const snow = style === "snow",
      moon = style === "moon";
    for (const s of [-1, 1]) {
      front.ribbon(cream, [
        [1.357, 0, 0.01],
        [1.531, s * 0.122, 0.094],
        [1.635, s * 0.105, 0.071],
      ]);
      front.ribbon(moon ? gold : trim, [
        [1.056, s * 0.105, 0.031],
        [1.303, s * 0.16, 0.026],
        [1.516, s * 0.215, 0.032],
      ]);
      back.ribbon(cream, [
        [1.042, 0, 0.02],
        [1.346, 0.048 * s, 0.02],
        [1.613, 0.166 * s, 0.029],
      ]);
    }
    front.oval(gold, 0, 1.43, 0.105, 0.111, 0.027);
    if (snow) {
      for (const s of [-1, 1]) front.oval(rose, s * 0.03, 1.42, 0.055, 0.073, 0.042, 0, -s * 0.19);
      front.oval(jade, 0.026, 1.5, 0.02, 0.041, 0.057, 0, -0.95);
      front.oval(cream, -0.042, 1.443, 0.012, 0.019, 0.061);
    } else if (moon) {
      front.oval(top, 0.032, 1.457, 0.084, 0.088, 0.043);
    } else {
      front.oval(new T.Color("#2978bc"), 0, 1.43, 0.084, 0.091, 0.043);
      front.oval(cream, 0, 1.43, 0.057, 0.081, 0.056, 4);
    }
    for (const [x, y] of [
      [0, 1.284],
      [0, 1.187],
      [-0.164, 1.416],
      [0.164, 1.416],
    ])
      front.oval(cream, x, y, 0.027, 0.038, 0.033, 4);
  }
  const belt = style === "snow" || style === "moon" ? cream : gold;
  f.loft(
    torso,
    [
      [1.039, 0.301, 0.369, 0.056],
      [1.108, 0.306, 0.375, 0.062],
    ],
    belt,
    32,
  );
  back.oval(belt, 0, 1.117, 0.044, 0.045, 0.057);
  for (const s of [-1, 1]) back.oval(belt, 0.083 * s, 1.122, 0.081, 0.052, 0.039, 0, s * 0.31);
}
