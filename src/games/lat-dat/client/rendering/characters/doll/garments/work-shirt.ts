import * as T from "three";
import type { Applique } from "./applique";
import { cream, tint, torso, type Fabric } from "./fabric";
import { riders, type Rider } from "../rider-marks";

const gold = new T.Color("#ffcc47"),
  ink = new T.Color("#263348"),
  brass = new T.Color("#994d26");
type Uniform = Rider | "fire" | "army" | "doctor" | "coffee" | "bread";

function apron(f: Fabric, top: T.Color, front: Applique, back: Applique, bread: boolean) {
  for (const s of [-1, 1]) {
    const x = s * 0.131;
    front.ribbon(top, [
      [1.36, x, 0.033],
      [1.633, x, 0.028],
    ]);
    back.ribbon(
      top,
      [
        [1.105, -x, 0.03],
        [1.551, x, 0.029],
        [1.633, x, 0.028],
      ],
      s < 0 ? 0.012 : 0.019,
    );
    f.loft(
      "chest",
      [
        [1.599, 0.032, 0.177, 0, x],
        [1.655, 0.031, 0.15, 0, x],
        [1.67, 0.029, 0.081, 0, x],
      ],
      top,
      14,
    );
  }
  f.loft(
    torso,
    [
      [1.006, 0.3, 0.368, 0.049],
      [1.135, 0.301, 0.378, 0.065],
      [1.179, 0.285, 0.352, 0.063],
    ],
    top,
    30,
  );
  front.ribbon(
    top,
    [
      [1.09, 0, 0.205],
      [1.256, 0, 0.176],
      [1.465, 0, 0.186],
    ],
    0.029,
  );
  for (const s of [-1, 1]) front.oval(gold, s * 0.13, 1.427, 0.015, 0.015, 0.048);
  if (bread) {
    front.oval(brass, 0, 1.295, 0.072, 0.149, 0.049, 0, -0.86);
    front.oval(gold, 0, 1.295, 0.061, 0.135, 0.062, 0, -0.86);
    for (const x of [-0.05, 0, 0.05]) front.oval(cream, x, 1.298 + x * 0.85, 0.011, 0.039, 0.079, 0, 0.34);
  } else {
    front.oval(cream, 0.08, 1.27, 0.046, 0.044, 0.051);
    front.oval(top, 0.08, 1.27, 0.029, 0.025, 0.066);
    front.ribbon(
      cream,
      [
        [1.209, 0, 0.05],
        [1.23, 0, 0.074],
        [1.315, 0, 0.088],
      ],
      0.071,
    );
    front.oval(brass, 0, 1.313, 0.078, 0.015, 0.083);
    front.oval(cream, 0, 1.181, 0.105, 0.013, 0.054);
    for (const x of [-0.025, 0.025])
      front.ribbon(
        cream,
        [
          [1.34, x, 0.007],
          [1.368, x + 0.015, 0.009],
          [1.409, x, 0.005],
        ],
        0.049,
      );
  }
}

export function workShirt(f: Fabric, style: Uniform, top: T.Color, trim: T.Color, front: Applique, back: Applique) {
  if (style === "coffee" || style === "bread") return apron(f, top, front, back, style === "bread");
  const zipper = style === "doctor" ? new T.Color("#9cbdd1") : trim;
  front.ribbon(zipper, [
    [1.02, 0, 0.011],
    [1.64, 0, 0.014],
  ]);
  for (const s of [-1, 1]) {
    const x = 0.146 * s;
    front.ribbon(tint(top, -0.17), [
      [1.121, x - 0.041 * s, 0.013],
      [1.226, x + 0.032 * s, 0.013],
    ]);
  }
  if (style === "doctor") {
    const teal = new T.Color("#148299");
    front.ribbon(teal, [
      [1.381, 0, 0.003],
      [1.628, 0, 0.124],
    ]);
    for (const s of [-1, 1]) {
      front.ribbon(
        new T.Color("#d1e7f2"),
        [
          [1.354, 0, 0.006],
          [1.544, 0.144 * s, 0.049],
          [1.621, 0.092 * s, 0.041],
        ],
        0.021,
      );
      front.ribbon(
        ink,
        [
          [s < 0 ? 1.35 : 1.281, s * 0.134, 0.012],
          [1.478, s * 0.168, 0.013],
          [1.62, s * 0.123, 0.014],
        ],
        0.036,
      );
    }
    front.oval(ink, 0.135, 1.284, 0.045, 0.045, 0.038);
    front.oval(cream, 0.135, 1.284, 0.028, 0.028, 0.051);
    for (const s of [-1, 1])
      front.ribbon(
        teal,
        [
          [1.238, -0.133 + s * 0.044, 0.011],
          [1.31, -0.133 + s * 0.042, 0.013],
          [1.36, -0.134, 0.015],
        ],
        0.045,
      );
    return;
  }
  if (style === "army" || style === "fire") {
    for (const s of [-1, 1]) {
      const x = 0.129 * s;
      front.ribbon(trim, [
        [1.263, x, 0.044],
        [1.293, x, 0.073],
        [1.421, x, 0.072],
      ]);
      front.ribbon(
        tint(top, 0.13),
        [
          [1.367, x, 0.016],
          [1.396, x, 0.078],
          [1.443, x, 0.079],
        ],
        0.021,
      );
      front.oval(gold, x, 1.397, 0.013, 0.013, 0.034);
      front.ribbon(trim, [
        [1.491, s * 0.102, 0.005],
        [1.585, s * 0.105, 0.093],
        [1.62, s * 0.087, 0.058],
      ]);
    }
    if (style === "army") {
      for (const y of [1.206, 1.306, 1.406, 1.506]) front.oval(gold, 0, y, 0.015);
      f.loft(
        torso,
        [
          [1.044, 0.306, 0.373, 0.054],
          [1.116, 0.307, 0.376, 0.063],
        ],
        brass,
        28,
      );
      front.ribbon(
        gold,
        [
          [1.051, 0, 0.054],
          [1.11, 0, 0.054],
        ],
        0.041,
      );
    } else {
      for (const layer of [front, back]) {
        const neon = new T.Color("#edfd53");
        layer.ribbon(
          neon,
          [
            [1.086, 0, 0.25],
            [1.166, 0, 0.25],
          ],
          0.034,
        );
        layer.ribbon(
          cream,
          [
            [1.111, 0, 0.25],
            [1.141, 0, 0.25],
          ],
          0.047,
        );
        layer.ribbon(
          neon,
          [
            [1.455, 0, 0.253],
            [1.507, 0, 0.273],
          ],
          0.03,
        );
      }
    }
    return;
  }
  const print = new T.Color(riders[style].ink);
  for (const layer of [front, back]) {
    for (const s of [-1, 1]) {
      layer.ribbon(print, [
        [1.414, 0.237 * s, 0.022],
        [1.526, s * 0.203, 0.041],
        [1.613, s * 0.139, 0.04],
      ]);
    }
    layer.ribbon(
      print,
      [
        [1.083, 0, 0.249],
        [1.11, 0, 0.247],
      ],
      0.029,
    );
  }
  front.text(style, print, 0.107, 1.434, style === "be" ? 0.106 : 0.165);
  back.text(style, print, 0, 1.349, style === "be" ? 0.295 : 0.4);
  front.ribbon(
    cream,
    [
      [1.466, 0, 0.013],
      [1.548, 0, 0.018],
    ],
    0.029,
  );
}
