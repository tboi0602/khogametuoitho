type Box = (
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: number,
  angle?: number,
) => void;
export function decorate(box: Box) {
  for (let i = 0; i < 56; i++) {
    const x = -6.82 + i * 0.39;
    if (x > 4 && x < 6.6) continue;
    box(x, 0.51, -4.984, 0.018, 0.93, 0.018, 3);
    box(x, 0.51, 4.984, 0.018, 0.93, 0.018, 3);
  }
  for (const sign of [-1, 1]) {
    for (const [x, w] of [
      [-1.5, 11],
      [10.8, 8.4],
    ])
      box(x, 1.04, sign * 4.966, w, 0.065, 0.06, 6);
    for (const z of [-3.2, 3.2])
      box(sign < 0 ? -6.965 : 14.965, 1.04, z, 0.07, 0.065, 3.6, 6);
    box(4, 3.52, sign * 4.92, 22, 0.15, 0.16, 6);
    box(sign < 0 ? -6.93 : 14.93, 3.52, 0, 0.14, 0.15, 10, 6);
    for (const x of [-3.39, 3.39])
      box(x, 1.77, 1.65 + sign * 0.092, 0.16, 3.54, 0.065, 6);
  }
  // Books are decorative and batched with the room, inside the lip of each shelf.
  for (const sign of [-1, 1])
    for (const x of [9.3, 12.9]) {
      for (let row = 0; row < 4; row++)
        for (let i = 0; i < 19; i++) {
          const key = i * 31 + row * 7 + Math.floor(x) * 3 + sign;
          if (key % 11 === 0) continue;
          const h = 0.27 + (key % 8) * 0.021;
          const y = 0.13 + 0.55 * row;
          box(
            x - 1.35 + i * 0.15,
            y + h / 2,
            sign * 4.414,
            0.139,
            h,
            0.225,
            [16, 6, 10, 1, 14, 7, 4, 12, 13][key % 9],
          );
          if (key % 3)
            box(
              x - 1.35 + i * 0.15,
              y + h - 0.08,
              sign * 4.296,
              0.129,
              0.023,
              0.014,
              15,
            );
        }
    }
  for (const z of [-3.15, 3.15]) {
    box(14.84, 1.94, z, 0.08, 2.15, 0.07, 0);
    box(14.84, 2.25, z, 0.08, 0.07, 2.48, 0);
    box(14.84, 2.98, z, 0.1, 0.08, 2.54, 6);
  }
  for (const z of [-1.95, 1.95]) {
    const x = z > 0 ? 10 : 12;
    box(x, 0.017, z, 3.85, 0.012, 2.42, 14);
    box(x, 0.025, z, 3.69, 0.01, 2.26, 13);
    box(x, 0.032, z, 3.58, 0.006, 2.15, 16);
    for (let i = -10; i <= 10; i++)
      box(x + i * 0.17, 0.037, z, 0.021, 0.005, 2.13, 3);
  }
  for (let i = 0; i < 17; i++) {
    const x = -3.12 + i * 0.39;
    box(x, 0.47, 1.56, 0.35, 0.83, 0.045, i % 2 ? 14 : 6);
    box(x, 0.47, 1.74, 0.35, 0.83, 0.045, i % 2 ? 14 : 6);
    box(
      x,
      2.69 + Math.cos(i * 0.39) * 0.29,
      1.533,
      0.23,
      0.23,
      0.032,
      [8, 7, 10, 12][i % 4],
      0.785,
    );
  }
  for (const z of [1.54, 1.76]) box(0, 1.01, z, 6.98, 0.13, 0.1, 5);
  for (let i = 0; i < 7; i++) {
    const x = 0.88 + i * 0.365,
      y = 1.7 + (i % 3) * 0.18;
    box(x, y + 0.244, -4.805, 0.037, 0.037, 0.018, 4);
    for (let j = 0; j < 4; j++)
      box(
        x,
        y + 0.095 - j * 0.066,
        -4.812,
        0.219 - 0.028 * (j % 2),
        0.019,
        0.008,
        4,
      );
  }
  for (const x of [-4.7, 0]) {
    for (let i = 0; i < 9; i++) {
      const h = 0.26 + ((i * 13) % 7) * 0.039;
      box(
        x - 0.54 + 0.128 * i,
        1.53 + h / 2,
        4.66,
        0.121,
        h,
        0.37,
        [7, 10, 8, 16, 15][i % 5],
      );
      box(x - 0.54 + 0.128 * i, 1.61, 4.471, 0.112, 0.024, 0.018, 0);
    }
  }
}
