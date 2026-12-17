import * as T from "three";
import { shapes } from "../../shapes";

const gold = 0xf0b24d,
  olive = 0x707535,
  leather = 0x552a1f;
export const stringY = 0.8,
  stringZ = 0.2;

// Sections along Y, with separate radii for width and profile depth.
type Ring = [number, number, number, number];
function profile(
  rows: Ring[],
  color: number,
  sides: number,
  side = 1,
  flat = false,
) {
  const pos: number[] = [],
    idx: number[] = [];
  for (const [j, [y, z, w, d]] of rows.entries()) {
    for (let i = 0; i < sides; i++) {
      const a = (i * Math.PI * 2) / sides;
      pos.push(Math.sin(a) * w, y * side, z - Math.cos(a) * d);
      const k = j * sides + i,
        l = j * sides + ((i + 1) % sides);
      if (j) idx.push(k - sides, k, l, l, l - sides, k - sides);
    }
  }
  const buffer = new T.BufferGeometry();
  buffer.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  buffer.setIndex(side === 1 ? idx : idx.reverse());
  buffer.computeVertexNormals();
  const g = buffer.toNonIndexed();
  if (flat) g.computeVertexNormals();
  const tint = new T.Color(color),
    rgb: number[] = [];
  for (let i = 0; i < g.attributes.position.count; i++)
    rgb.push(tint.r, tint.g, tint.b);
  g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  return g;
}

export function moonBow(withString = true) {
  const b = shapes(true);
  b.rod(leather, [0, -0.15, 0], [0, 0.15, 0], 0.035);
  for (let i = 0; i < 9; i++) {
    const y = -0.132 + i * 0.029;
    b.rod(
      i % 2 ? 0x68311f : 0x834630,
      [-0.003, y, 0],
      [0.003, y + 0.023, 0],
      0.038,
    );
  }
  for (const s of [-1, 1]) {
    const wood: Ring[] = [
      [0.13, 0, 0.034, 0.033],
      [0.21, -0.007, 0.038, 0.041],
      [0.29, -0.033, 0.04, 0.047],
      [0.36, -0.041, 0.039, 0.05],
      [0.43, -0.028, 0.036, 0.045],
      [0.5, -0.002, 0.032, 0.041],
      [0.56, 0.037, 0.029, 0.038],
      [0.61, 0.086, 0.027, 0.034],
      [0.66, 0.141, 0.024, 0.03],
      [0.704, 0.178, 0.02, 0.026],
      [0.75, 0.197, 0.018, 0.022],
      [0.8, 0.2, 0.015, 0.017],
    ];
    b.coloredPart(profile(wood, 0xcf762e, 10, s));
    const laminate: Ring[] = wood.map(([y, z, w, d]) => [
      y,
      z - d * 0.9,
      w * 0.72,
      d * 0.23,
    ]);
    b.coloredPart(profile(laminate, 0x71351e, 8, s));
    for (const y of [0.14, 0.184])
      b.rod(
        gold,
        [0, s * (y - 0.012), 0],
        [0, s * (y + 0.012), 0],
        0.046,
        0.045,
      );
    b.rod(0x9e5d27, [0, s * 0.15, 0], [0, s * 0.18, 0], 0.044);
    const tip: Ring[] = [
      [0.784, 0.2, 0.018, 0.02],
      [0.8, 0.2, 0.022, 0.024],
      [0.818, 0.195, 0.018, 0.016],
      [0.833, 0.18, 0.013, 0.013],
      [0.838, 0.175, 0, 0],
    ];
    b.coloredPart(profile(tip, gold, 8, s));
    for (const face of [-1, 1]) {
      const inset: Ring[] = [
        [0.176, 0.004, 0.006, 0.022],
        [0.27, -0.011, 0.011, 0.029],
        [0.345, -0.023, 0.013, 0.035],
        [0.402, -0.019, 0.011, 0.024],
        [0.474, 0.006, 0, 0],
      ];
      const tile = profile(inset, gold, 8, s).translate(face * 0.032, 0, 0);
      b.coloredPart(tile);
      b.coloredPart(
        profile(
          inset.map(([y, z, w, d]) => [y, z, w, d * 0.8]),
          olive,
          8,
          s,
        ).translate(face * 0.035, 0, 0),
      );
      b.gem(gold, face * 0.043, s * 0.164, 0, 0.024, 0.084, 0.062);
      b.gem(0x13996a, face * 0.053, s * 0.164, 0, 0.021, 0.06, 0.041);
      for (let i = 0; i < 3; i++) {
        const y = 0.278 + i * 0.039;
        b.gem(
          gold,
          face * 0.048,
          s * y,
          -0.021 + 0.008 * (i % 2),
          0.008,
          0.037,
          0.014,
          s * (i % 2 ? 0.52 : -0.52),
        );
      }
    }
  }
  const bow = b.mesh();
  if (withString) {
    const cord = shapes(true);
    for (const side of [-1, 1])
      cord.rod(
        0xf7e1b6,
        [0, side * stringY, stringZ],
        [0, 0.11, stringZ],
        0.0026,
      );
    const string = cord.mesh();
    string.name = "Bowstring";
    const g = string.geometry;
    const p = g.getAttribute("position");
    const pull = new T.Float32BufferAttribute(new Float32Array(p.count * 3), 3);
    pull.name = "Pull";
    for (let i = 0; i < p.count; i++)
      if (Math.abs(p.getY(i) - 0.11) < 0.01) pull.setXYZ(i, 0.036, 0, 0.32);
    g.morphTargetsRelative = true;
    g.morphAttributes.position = [pull];
    string.updateMorphTargets();
    bow.add(string);
  }
  return bow;
}

export const arrowLength = 0.755;

// Unit mesh from the nock to +Y. Keep the same length through release and impact.
export function rangerArrow() {
  const b = shapes(true);
  b.rod(0xd88b3b, [0, 0.023, 0], [0, 0.837, 0], 0.0095, 0.0085);
  b.rod(olive, [0, 0, 0], [0, 0.052, 0], 0.011);
  for (const y of [0.05, 0.222, 0.816, 0.838])
    b.rod(
      y > 0.5 ? gold : 0xffeac5,
      [0, y - 0.008, 0],
      [0, y + 0.008, 0],
      0.014,
    );
  for (let j = 0; j < 3; j++) {
    const f: Ring[] = [
      [0.052, 0.009, 0.002, 0.002],
      [0.041, 0.027, 0.002, 0.007],
      [0.059, 0.028, 0.003, 0.016],
      [0.158, 0.026, 0.003, 0.017],
      [0.213, 0.012, 0.002, 0.005],
      [0.218, 0.008, 0, 0],
    ];
    b.coloredPart(
      profile(f, j === 0 ? 0xffe7b2 : olive, 4).rotateY((j * 2 * Math.PI) / 3),
    );
  }
  b.coloredPart(
    profile(
      [
        [0.839, 0, 0.009, 0.009],
        [0.865, 0, 0.02, 0.042],
        [0.899, 0, 0.016, 0.038],
        [1, 0, 0, 0],
      ],
      0x889eb2,
      4,
      1,
      true,
    ),
  );
  for (const s of [-1, 1]) {
    b.rod(gold, [s * 0.008, 0.834, 0], [s * 0.019, 0.867, 0], 0.004);
    b.rod(gold, [s * 0.019, 0.867, 0], [0, 0.997, 0], 0.004, 0.001);
  }
  const arrow = b.mesh();
  arrow.geometry.scale(1, arrowLength, 1);
  return arrow;
}
