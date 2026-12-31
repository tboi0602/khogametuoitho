import { DoubleSide } from "three";
import type { Fitting } from "../../../../logic/solo/maps/school/fittings";
import type { CampusMesh } from "./campus-mesh";
import { surfaceGrid } from "./parametric-surface";

function bust(m: CampusMesh) {
  const wood = m.weathered("timber"),
    ivory = "#fff2c6",
    x = -0.83;
  m.box(wood, -1.04, 0.755, -0.02, 1.06, 1.38, 0.56);
  for (const h of [0.16, 1.35, 1.427]) m.box("#773b25", -1.04, h, -0.02, 1.17, 0.08, 0.652);
  m.box("#86402b", -1.04, 0.78, 0.266, 0.852, 0.95, 0.024);
  m.box(wood, -1.04, 0.78, 0.282, 0.795, 0.895, 0.022);
  m.rod(ivory, [x, 1.467, 0], [x, 1.57, 0], 0.184);
  m.ball(ivory, x, 1.645, 0, 0.31, 0.147, 0.158);
  m.rod(ivory, [x, 1.625, 0], [x, 1.859, 0], 0.092);
  m.ball(ivory, x, 1.922, 0, 0.135, 0.174, 0.139);
  m.ball("#eadbb1", x, 1.964, -0.058, 0.141, 0.138, 0.104);
  m.ball(ivory, x, 1.917, 0.132, 0.027, 0.057, 0.038);
  for (const s of [-1, 1]) {
    m.ball(ivory, x + s * 0.134, 1.91, 0.004, 0.021, 0.042, 0.024);
    m.ball("#b59970", x + s * 0.048, 1.952, 0.127, 0.022, 0.006, 0.005);
    m.rod("#decd9d", [x, 1.869, 0.137], [x + s * 0.057, 1.852, 0.121], 0.011);
    m.box("#faf0c9", x + s * 0.058, 1.734, 0.111, 0.115, 0.097, 0.047, 0, s * 0.54);
  }
  m.ball("#f6eaca", x, 1.793, 0.106, 0.053, 0.095, 0.047);
  m.tapered("#82ab61", -1.368, 1.468, 0.012, 0.094, 0.314);
  for (let i = 0; i < 9; i++) {
    const x = -1.368 + (i - 4) * 0.099,
      y = 2.39 + 0.17 * Math.cos(i * 4.9);
    m.rod("#669342", [-1.368, 1.75, 0], [x, y, 0], 0.008);
    m.petal("#86b24b", x, y, 0, 0.244, 0.054, 1.07, i * 1.77);
  }
}

export function musicStage(m: CampusMesh, p: Fitting) {
  if (p.kind !== "rostrum") return;
  m.at(p, p.y);
  const navy = "#1a1b53",
    red = "#c61622",
    gold = "#ffc536";
  // The folds run all the way to the hem, with a separate crimson panel.
  for (const [width, x, z, paint] of [
    [8.31, 0, -0.458, navy],
    [2.11, -1, -0.363, red],
  ] as const) {
    const curtain = m.surface("velvet-" + paint, Math.round(width * 190), 8, (c) => {
      c.fillStyle = paint;
      c.fillRect(0, 0, c.canvas.width, 8);
      for (let i = 0; i < c.canvas.width; i++) {
        c.fillStyle = "rgba(4,0,19," + (0.23 + 0.22 * Math.cos((i / 190) * 29)) + ")";
        c.fillRect(i, 0, 1, 8);
      }
    });
    m.geometry(
      surfaceGrid(Math.round(width * 24), 8, (u, v) => [
        x + (u - 0.5) * width,
        3.37 * v + 0.034,
        z + 0.041 * Math.cos(u * width * 29 + v * 0.44),
      ]),
      curtain,
    );
  }
  const star = m.surface(
    "gold-star",
    384,
    384,
    (c) => {
      c.font = "376px serif";
      c.fillStyle = gold;
      c.textAlign = "center";
      c.fillText("★", 192, 324);
    },
    false,
  );
  star.alphaTest = 0.48;
  m.face(star, -1, 2.693, -0.283, 0.83, 0.83);
  m.sign(
    "NƯỚC CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM MUÔN NĂM !",
    0,
    3.363,
    -0.215,
    8.17,
    0.402,
    "#ae2524",
    "#ffe273",
    0,
    true,
  );
  const congress = m.surface("congress", 1024, 760, (c) => {
    const sky = c.createLinearGradient(0, 0, 0, 760);
    sky.addColorStop(0, "#278fce");
    sky.addColorStop(1, "#d8ebfc");
    c.fillStyle = sky;
    c.fillRect(0, 0, 1024, 760);
    c.strokeStyle = "#ffeb98";
    c.lineWidth = 6;
    c.strokeRect(12, 12, 1000, 736);
    c.textAlign = "center";
    c.fillStyle = "#c61c2c";
    c.font = "bold 112px serif";
    c.fillText("ĐẠI HỘI LIÊN ĐỘI", 512, 349, 947);
    c.font = "bold 61px serif";
    c.fillText("LIÊN ĐỘI THCS NGUYỄN THÁI BÌNH", 512, 463, 932);
    c.font = "italic 53px serif";
    c.fillText("Năm học 2018 - 2019", 512, 566);
    c.beginPath();
    c.arc(512, 133, 89, 0, 7);
    c.fill();
    c.fillStyle = "#ffd836";
    c.font = "bold 111px serif";
    c.fillText("★", 512, 168);
  });
  m.face(congress, 1.664, 1.862, -0.317, 2.57, 1.909);
  bust(m);
  // The standard sits forward and just to the left of the bust.
  m.rod("#9e6734", [-0.959, 0.021, 0.419], [-0.959, 2.896, 0.419], 0.02);
  m.rod("#7f4d24", [-0.959, 0.018, 0.419], [-0.959, 0.096, 0.419], 0.156);
  m.ball(gold, -0.959, 2.915, 0.419, 0.038, 0.079, 0.038);
  const standard = m.surface("mang-non", 512, 832, (c) => {
    c.fillStyle = "#df1726";
    c.fillRect(0, 0, 512, 832);
    c.strokeStyle = c.fillStyle = "#ffd030";
    c.lineWidth = 12;
    c.beginPath();
    c.arc(256, 481, 158, 0, 7);
    c.stroke();
    c.font = "bold 144px serif";
    c.fillText("★", 127, 493);
    c.fillRect(273, 419, 10, 164);
    c.fillStyle = "#388343";
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.ellipse(278 + s * 49, 456 + i * 43, 66, 18, -s * 0.49, 0, 7);
        c.fill();
      }
    c.fillStyle = "#ffcb37";
    c.fillRect(117, 568, 278, 53);
    c.fillStyle = "#9c2425";
    c.font = "bold 32px Arial";
    c.fillText("SẴN SÀNG", 167, 605);
  });
  standard.side = DoubleSide;
  m.geometry(
    surfaceGrid(20, 12, (u, v) => [
      -0.959 + (0.094 + 0.764 * (1 - v)) * (u - 0.76),
      0.58 + v * 2.215 + u * 0.256 * (1 - v),
      0.446 + Math.sin(u * 16 + v) * 0.049,
    ]),
    standard,
  );
}
