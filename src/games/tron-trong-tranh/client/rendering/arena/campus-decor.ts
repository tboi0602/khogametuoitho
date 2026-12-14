import * as T from "three";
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

export function directions(group: T.Group) {
  for (const [text, x, z, rotation, color] of [
    ["XƯỞNG MỸ THUẬT", 5.3, -4.99, 0, "#8a3b68"],
    ["NHÀ THỂ CHẤT", 5.3, 4.99, Math.PI, "#265691"],
    ["THÍ NGHIỆM", -6.99, 0, Math.PI / 2, "#176b64"],
    ["TỦ ĐỒ", 14.99, 0, -Math.PI / 2, "#985131"],
  ] as const) {
    const canvas = document.createElement("canvas");
    canvas.width = 768;
    canvas.height = 128;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 768, 128);
    ctx.strokeStyle = ctx.fillStyle = "#fff2d1";
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, 756, 116);
    ctx.textAlign = "center";
    ctx.font = "bold 63px Arial";
    ctx.fillText(text, 384, 89);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    const sign = new T.Mesh(
      new T.PlaneGeometry(2.4, 0.4),
      new T.MeshBasicMaterial({ map }),
    );
    sign.position.set(x, 2.85, z);
    sign.rotation.y = rotation;
    group.add(sign);
  }
}
export function decorateCampus(box: Box) {
  for (const z of [-9, 9])
    for (let x = -10; x <= 20; x += 6) {
      box(x, 3.52, z, 2.26, 0.14, 0.61, 4);
      box(x, 3.43, z, 2.16, 0.05, 0.51, 15);
    }
  for (const sign of [-1, 1]) {
    for (const x of [4, 6.6]) box(x, 1.31, sign * 5.1, 0.07, 2.62, 0.26, 6);
    for (const z of [-1.4, 1.4])
      box(sign < 0 ? -7.1 : 15.1, 1.31, z, 0.26, 2.62, 0.07, 6);
    for (const y of [0.18, 2.88, 3.48])
      box(4, y, sign * 12.96, 38, 0.11, 0.08, 6);
  }
  // Art prints, stacked sketchbooks, and ceramic paint pots.
  for (const [i, x] of [-4, 1, 8, 13].entries()) {
    const z = i % 2 ? -10.45 : -8.9;
    box(x, 1.27, z + 0.097, 1.31, 1.31, 0.022, 15);
    for (let j = 0; j < 4; j++)
      box(
        x,
        1.27,
        z + 0.116 + 0.007 * j,
        1.23 - 0.25 * j,
        1.23 - 0.25 * j,
        0.01,
        [7, 8, 10, 12][(i + j) % 4],
        Math.PI * 0.25,
      );
    for (let j = 0; j < 5; j++)
      box(
        x - 0.93 + j * 0.465,
        0.26,
        z - 0.096,
        0.42,
        0.51,
        0.025,
        [18, 11, 8, 9, 2][j],
      );
  }
  for (let j = 0; j < 7; j++) {
    const x = 3 + j * 0.37;
    box(x, 1.103, -8.55, 0.23, 0.205, 0.23, [2, 7, 8, 18, 11, 10, 12][j]);
    box(x, 1.21, -8.55, 0.25, 0.035, 0.25, 0);
  }
  // Black keys and sheet music.
  for (const z of [-11, -7.25]) {
    for (let j = 0; j < 27; j++) {
      const x = -12.96 + j * 0.15;
      if (j % 7 !== 2 && j % 7 !== 6)
        box(x, 0.86, z + 0.532, 0.09, 0.046, 0.214, 17);
      box(x + 0.054, 0.78, z + 0.732, 0.013, 0.14, 0.01, 4);
    }
    box(-11, 1.13, z + 0.453, 1.1, 0.49, 0.023, 15);
    for (let j = 0; j < 5; j++)
      box(-11, 1.04 + j * 0.05, z + 0.47, 0.94, 0.012, 0.01, 4);
  }
  for (let i = 0; i < 15; i++) {
    const z = -4.9 + i * 0.7;
    for (let j = 0; j < 3; j++)
      box(22.19, 1.92 - j * 0.07, z, 0.026, 0.033, 0.42, 4);
    box(22.18, 1.54, z, 0.045, 0.17, 0.31, 0);
    box(22.15, 1.1, z + 0.21, 0.09, 0.21, 0.057, 6);
  }
  for (const z of [-3.25, 2.95])
    for (const side of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const x = -11 + side * (0.84 + 0.215 * i);
        const h = 0.26 + i * 0.06;
        box(x, 0.87 + h / 2, z, 0.17, h, 0.17, [11, 9, 8, 2][i]);
        box(x, 0.9 + h, z, 0.1, 0.08, 0.1, 0);
      }
  // Basketball court lines and coloured keys.
  box(4, 0.013, 8.87, 8.8, 0.01, 5.72, 5);
  for (const z of [6.13, 11.61]) box(4, 0.024, z, 8.6, 0.01, 0.06, 0);
  for (const x of [-0.28, 4, 8.28]) box(x, 0.024, 8.87, 0.06, 0.01, 5.52, 0);
  for (const x of [0.47, 7.53]) box(x, 0.022, 8.87, 1.41, 0.006, 2.21, 7);
  for (const sign of [-1, 1]) {
    box(4 + sign * 7.4, 2.3, 12.936, 3.65, 0.85, 0.06, 4);
    for (let i = 0; i < 5; i++)
      box(
        4 + sign * 7.4 + (i - 2) * 0.58,
        2.3,
        12.89,
        0.33,
        0.33,
        0.04,
        [7, 8, 2, 12, 11][i],
        0.785,
      );
  }
}
