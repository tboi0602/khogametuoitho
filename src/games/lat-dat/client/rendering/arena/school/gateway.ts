import { gate } from "../../../../logic/solo/maps/school/plan";
import type { CampusMesh } from "./campus-mesh";

function schoolName(m: CampusMesh) {
  return m.surface(
    "entrance-enamel",
    2048,
    336,
    (c) => {
      const enamel = c.createLinearGradient(0, 0, 0, 336);
      enamel.addColorStop(0, "#062e55");
      enamel.addColorStop(0.74, "#0b467a");
      enamel.addColorStop(1, "#092e56");
      c.fillStyle = enamel;
      c.fillRect(0, 0, 2048, 336);
      const foil = c.createLinearGradient(0, 90, 0, 241);
      foil.addColorStop(0, "#fce6a4");
      foil.addColorStop(0.5, "#fff3c0");
      foil.addColorStop(1, "#eeb355");
      c.fillStyle = foil;
      c.textAlign = "center";
      c.shadowColor = "#031c32";
      c.shadowBlur = 3;
      c.shadowOffsetX = 4;
      c.shadowOffsetY = 6;
      c.font = "bold 142px 'Times New Roman',serif";
      c.fillText("NGUYỄN THÁI BÌNH", 1024, 237, 1660);
      c.shadowOffsetY = c.shadowOffsetX = 2;
      c.fillStyle = "#ffe69c";
      c.font = "bold 53px Arial";
      c.fillText("TRƯỜNG TRUNG HỌC CƠ SỞ", 1024, 79);
      c.font = "bold 25px Arial";
      c.fillText("ỦY BAN NHÂN DÂN", 232, 44);
      c.fillText("XÃ TUY AN NAM", 232, 74);
      c.font = "bold 36px Arial";
      c.fillText("ĐỊA CHỈ  THÔN HÒA ĐA, XÃ TUY AN NAM, TỈNH ĐẮK LẮK", 659, 306, 1174);
      c.fillText("ĐIỆN THOẠI  0257 3789188", 1711, 306, 560);
    },
    false,
  );
}

function gateFlags(m: CampusMesh) {
  const colors = ["#ffdc32", "#ff7948", "#173891", "#e81b2b", "#f58dbc", "#66cea0", "#f71b65"];
  for (const [i, color] of colors.entries()) {
    const x = (i - 3) * 1.26,
      center = i === 3,
      y = center ? 8.02 : 7.55;
    m.rod("#adbbc4", [x, 6.01, 0.26], [x, y, 0.26], 0.019);
    m.ball("#f0b852", x, y, 0.26, 0.036, 0.036, 0.036);
    const banner = m.surface(
      "gate-flag-" + color,
      192,
      256,
      (c) => {
        c.fillStyle = color;
        c.fillRect(0, 0, 192, 256);
        if (center) {
          c.fillStyle = "#ffde33";
          c.beginPath();
          for (let i = 0; i < 10; i++) {
            const a = (i * Math.PI) / 5,
              r = i % 2 ? 29 : 72;
            c.lineTo(96 + Math.sin(a) * r, 128 - Math.cos(a) * r * 0.75);
          }
          c.fill();
        }
      },
      false,
    );
    m.flag(banner, x, y - 0.579, 0.26, center ? 0.89 : 0.39, 1.12);
  }
}

export function gateway(m: CampusMesh) {
  m.at(gate);
  const { shared, post, path, apron } = gate;
  const cream = "#ffedaf",
    trim = "#f1bc50",
    blue = "#105182";
  for (const x of [-shared, shared, post]) {
    const small = x === post,
      w = small ? 0.68 : 0.902,
      h = small ? 2.76 : 4.49;
    m.box(cream, x, h / 2, 0.26, w, h, w);
    for (const y of [0.108, 1.224, h - 0.092]) {
      m.box(trim, x, y, 0.26, w + 0.105, 0.17, w + 0.105);
      m.box("#ffe294", x, y - 0.104, 0.26, w + 0.042, 0.051, w + 0.042);
      m.box("#ffda74", x, y + 0.095, 0.26, w + 0.134, 0.038, w + 0.134);
    }
    if (small) continue;
    m.box("#edf0ec", x, 4.96, 0.26, 0.78, 0.98, 0.786);
    m.box(trim, x, 5.385, 0.26, 0.861, 0.16, 0.877);
    m.box("#97a19f", x, 3.68, -0.212, 0.221, 0.065, 0.073);
    m.box("#ebf2ef", x, 3.657, -0.256, 0.184, 0.044, 0.042);
  }
  m.box(blue, 0, 4.895, 0.26, 7.25, 1.18, 0.45);
  m.box(cream, 0, 5.74, 0.26, 9.77, 0.59, 2.04);
  m.box("#fff3ca", 0, 5.465, 0.26, 9.79, 0.056, 2.064);
  for (const y of [6.017, 6.102]) m.box(trim, 0, y, 0.26, 9.91, 0.072, 2.14);
  m.box(cream, 0, 6.058, 0.26, 9.8, 0.057, 2.07);
  m.box(cream, path, 2.94, 0.26, post - shared, 0.38, 0.46);
  m.box(trim, path, 3.17, 0.26, post - shared, 0.13, 0.77);
  const name = schoolName(m);
  for (const side of [-1, 1]) {
    const yaw = side === 1 ? 0 : Math.PI;
    m.face(name, 0, 4.889, 0.26 + side * 0.232, 7.167, 1.17, yaw);
    m.sign("CỔNG HỌC SINH", path, 2.94, 0.26 + side * 0.24, 1.83, 0.34, blue, "#ffe98b", yaw);
  }
  gateFlags(m);
  m.box("#e5cda7", (post - shared) / 2, -0.026, -apron / 2, post + shared, 0.063, apron);
  for (const x of [-shared, post])
    for (let i = 0; i < 20; i++) m.foliage(i % 2 ? "#599448" : "#87b753", x, 0.57, -0.56 - i * 0.45, 0.29, 0.27, 0.34);
  m.at();
}
