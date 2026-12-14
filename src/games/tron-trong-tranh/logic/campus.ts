type Block = (
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: number,
) => void;

export const campus = { left: -15, right: 23, front: -13, back: 13 };
export function campusArea(x: number, z: number) {
  if (z < -5)
    return x < -6 ? "Phòng nhạc" : x > 15 ? "Kho đạo cụ" : "Xưởng mỹ thuật";
  if (z > 5)
    return x < -6 ? "Khán đài" : x > 15 ? "Kho thể thao" : "Nhà thể chất";
  if (x < -7) return "Phòng thí nghiệm";
  if (x > 15) return "Hành lang tủ đồ";
  if (x > 7) return "Phòng đọc sách";
  return z > 1.65
    ? "Khu kệ cặp"
    : x < 0
      ? "Nửa lớp gần cửa sổ"
      : "Nửa lớp gần bảng tin";
}

// Two long galleries and two side wings form a loop around the original classrooms.
export function expandSchool(block: Block) {
  const { left, right, front, back } = campus;
  const w = right - left,
    d = back - front,
    cx = (left + right) / 2;
  block(cx, -0.054, 0, w, 0.12, d, 19);
  block(cx, 3.65, 0, w, 0.1, d, 15);
  for (const z of [front - 0.1, back + 0.1]) {
    for (let i = 0; i < 19; i++) {
      const x = left + 1 + i * 2;
      block(
        x,
        1.8,
        z,
        2,
        3.6,
        0.2,
        (z < 0
          ? [18, 11, 7, 8, 1, 12, 2, 9, 10]
          : [4, 10, 9, 2, 3, 12, 1, 8, 7])[i % 9],
      );
    }
  }
  for (const x of [left - 0.1, right + 0.1]) {
    block(x, 1.8, 0, 0.2, 3.6, d, x < 0 ? 9 : 18);
    for (const z of [-8, 8]) block(x, 1, z, 0.26, 2, 9, 3);
  }
  // Return walls and recesses between halls, with open lanes on both sides.
  for (const x of [-7, 15])
    for (const z of [-9.2, 9.2]) {
      block(x, 1.8, z, 0.26, 3.6, 3.35, z < 0 ? 18 : 10);
      block(x + 0.58, 1.08, z + 1.6, 1.4, 2.16, 0.18, 4);
      block(x - 0.58, 0.78, z - 1.6, 1.4, 1.56, 0.18, 8);
    }
  // Art studio. Hinged screens, a workbench and coloured paint storage.
  for (const [i, x] of [-4, 1, 8, 13].entries()) {
    const z = i % 2 ? -10.45 : -8.9;
    block(x, 1.06, z, 2.8, 2.12, 0.17, [11, 18, 2, 8][i]);
    block(x - 1.34, 0.9, z + 0.61, 0.17, 1.8, 1.3, [18, 10, 3, 7][i]);
    block(x + 1.34, 0.68, z - 0.51, 0.17, 1.36, 1.14, [7, 9, 12, 14][i]);
  }
  for (let i = 0; i < 8; i++) {
    const x = 2.25 + 0.53 * i;
    block(x, 0.54, -12.45, 0.52, 1.08, 1, [7, 11, 18, 10, 9, 2, 12, 8][i]);
  }
  block(4.2, 0.94, -8.55, 3.5, 0.12, 1.46, 6);
  for (const x of [2.6, 5.8]) block(x, 0.44, -8.55, 0.16, 0.88, 1.34, 5);
  // Tiered seating, gymnastics mats and an equipment tunnel.
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const h = (i + 1) * 0.4;
      block(
        4 + sign * 7.4,
        h / 2,
        9.56 + i * 0.89,
        4.4,
        h,
        0.89,
        [10, 9, 2, 3][i],
      );
    }
    block(4 + sign * 5.4, 0.62, 7.6, 2.65, 1.24, 0.72, sign > 0 ? 11 : 12);
    block(4 + sign * 5.4, 0.87, 8.14, 0.75, 1.74, 0.45, sign > 0 ? 18 : 3);
    block(4 + sign * 2.08, 0.88, 11.39, 0.22, 1.76, 1.26, 7);
  }
  block(4, 1.83, 11.39, 4.38, 0.14, 1.26, 7);
  for (let i = 0; i < 4; i++)
    block(5.8, 0.12 + 0.24 * i, 8.4, 1.7, 0.24, 1.1, [12, 2, 8, 7][i]);
  // Science islands with gaps under the worktops.
  for (const z of [-3.25, 2.95]) {
    block(-11, 0.81, z, 4.15, 0.12, 1.25, 4);
    for (const x of [-12.8, -9.2])
      block(x, 0.375, z, 0.55, 0.75, 1.2, z < 0 ? 2 : 12);
    block(-11, 1.32, z, 1.38, 0.9, 0.35, 9);
  }
  block(-13.35, 1.12, 0, 0.35, 2.24, 2.8, 16);
  block(-12.74, 0.65, 1.31, 1.4, 1.3, 0.18, 12);
  // Locker banks with a staggered route and side pockets.
  for (let i = 0; i < 15; i++)
    block(
      22.6,
      1.12,
      -4.9 + i * 0.7,
      0.8,
      2.24,
      0.69,
      [18, 11, 8, 2, 9][i % 5],
    );
  for (const [i, z] of [-3.45, 0, 3.45].entries()) {
    const x = i === 1 ? 20 : 17.8;
    block(x, 1.13, z, 0.72, 2.26, 3.1, [10, 18, 3][i]);
    block(x - 0.7, 0.69, z + 1.45, 1.8, 1.38, 0.26, 8);
  }
  // Music room and storage corners.
  for (const z of [-11, -7.25]) {
    block(-11, 0.69, z, 4.15, 1.38, 0.89, 17);
    block(-11, 0.77, z + 0.55, 4.15, 0.14, 0.36, 0);
    block(-11, 0.25, z + 1.35, 1.72, 0.5, 0.42, 6);
  }
  for (const x of [-12.1, 18.3, 20.95])
    for (const z of [7.6, 11.65, ...(x > 0 ? [-7.6, -11.65] : [])]) {
      const palette = x < 0 ? [10, 9, 1] : z > 0 ? [7, 8, 1] : [18, 11, 9];
      block(x, 0.52, z, 2.04, 1.04, 1.25, palette[0]);
      block(x + 0.47, 1.47, z, 1.1, 0.86, 1.15, palette[1]);
      block(x + 0.48, 2.15, z, 0.8, 0.5, 0.82, palette[2]);
    }
}
