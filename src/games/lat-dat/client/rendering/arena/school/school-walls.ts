import { computerLab } from "./computer-lab";
import openingDay from "./le-khai-giang.png";
import sourcePortrait from "./chan-dung.png";
import classroomMap from "./ban-do.png";
import { mirrorCenter, type Room } from "../../../../logic/solo/maps/school/plan";
import type { CampusMesh } from "./campus-mesh";

const wine = "#982f21",
  gold = "#ffe399",
  oak = "#794629",
  normal = -Math.PI / 2;

// Both images are small, original details from the user's classroom photographs.
function portrait(m: CampusMesh, x: number) {
  m.box("#9d653b", x - 0.047, 3.19, -1.32, 0.078, 0.47, 0.37);
  m.box("#f2dbb5", x - 0.09, 3.19, -1.32, 0.017, 0.428, 0.327);
  m.face(m.picture(sourcePortrait.src), x - 0.102, 3.19, -1.32, 0.28, 0.369, normal);
}

function fiveLessons(m: CampusMesh, x: number) {
  const poster = m.surface(
    "five-lessons",
    810,
    560,
    (c) => {
      c.fillStyle = "#edf5ec";
      c.fillRect(0, 0, 810, 560);
      c.strokeStyle = c.fillStyle = "#235487";
      c.lineWidth = 12;
      c.strokeRect(9, 9, 792, 542);
      c.textAlign = "center";
      c.font = "bold 64px Arial";
      c.fillText("5 ĐIỀU BÁC HỒ DẠY", 405, 100, 744);
      c.textAlign = "left";
      c.font = "bold 41px Arial";
      const lessons = [
        "Yêu Tổ quốc, yêu đồng bào",
        "Học tập tốt, lao động tốt",
        "Đoàn kết tốt, kỷ luật tốt",
        "Giữ gìn vệ sinh thật tốt",
        "Khiêm tốn, thật thà, dũng cảm",
      ];
      lessons.forEach((line, i) => c.fillText(i + 1 + ". " + line, 41, 192 + i * 78, 737));
    },
    false,
  );
  m.box("#536a81", x - 0.045, 1.99, 1.37, 0.08, 0.786, 1.12);
  m.face(poster, x - 0.09, 1.99, 1.37, 1.094, 0.758, normal);
  const quote = m.surface(
    "letter-1945",
    1024,
    480,
    (c) => {
      c.fillStyle = "#fffaf0";
      c.fillRect(0, 0, 1024, 480);
      c.strokeStyle = "#956d3f";
      c.lineWidth = 10;
      c.strokeRect(6, 6, 1012, 468);
      c.fillStyle = "#263953";
      c.font = "bold 53px Arial";
      c.textAlign = "center";
      const lines = [
        "Non sông Việt Nam có trở nên tươi đẹp",
        "hay không, dân tộc Việt Nam có bước",
        "tới đài vinh quang để sánh vai với các",
        "cường quốc năm châu được hay không,",
        "chính là nhờ một phần lớn ở công",
        "học tập của các em.",
      ];
      lines.forEach((line, i) => c.fillText(line, 512, 76 + i * 65, 955));
      c.font = "italic bold 40px Arial";
      c.fillText("Hồ Chí Minh", 763, 450);
    },
    false,
  );
  m.face(quote, x - 0.09, 2.692, 1.37, 1.15, 0.539, normal);
}

function backOfClass(m: CampusMesh, x: number) {
  const z = -1.35;
  m.box("#e5dcca", x + 0.033, 2.1, z, 0.056, 1.58, 1.14);
  m.face(m.picture(classroomMap.src), x + 0.066, 2.1, z, 1.07, 1.505, Math.PI / 2);
  m.sign("CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM", x + 0.075, 2.822, z, 1.08, 0.089, "#faf7e9", "#3c3529", Math.PI / 2);
  for (const side of [-1, 1]) {
    const u = z + side * 1.91,
      cy = 2.79,
      front = x + 0.367;
    m.box("#685440", x + 0.052, cy + 0.06, u, 0.1, 0.294, 0.133);
    m.rod("#414540", [x + 0.06, cy + 0.04, u], [front, cy, u], 0.054);
    for (const r of [0.139, 0.242, 0.328]) m.ring("#413f39", front + 0.07, cy, u, r, [1, 0, 0]);
    for (let i = 0; i < 18; i++) {
      const a = (i * Math.PI) / 9;
      m.rod(
        "#57544b",
        [front + 0.093, cy, u],
        [front + 0.07, cy + Math.sin(a) * 0.329, u + Math.cos(a) * 0.329],
        0.006,
      );
    }
    m.fan(front, cy, u, true);
    m.rod("#593b2e", [front, cy, u], [front + 0.105, cy, u], 0.082);
    m.rod("#43403b", [x + 0.21, cy, u + 0.079], [x + 0.21, cy - 0.619, u + 0.079], 0.006);
    m.ring("#34271f", x + 0.21, cy - 0.651, u + 0.079, 0.032, [1, 0, 0]);
  }
}

const boardTitles = {
  class: "Ngày tựu trường",
  chemistry: "Hóa học",
  biology: "Sinh học",
  council: "Họp Hội đồng sư phạm",
};

function board(m: CampusMesh, x: number, purpose: keyof typeof boardTitles) {
  const topic = boardTitles[purpose];
  const slate = m.surface("chalk-" + topic, 1024, 384, (c) => {
    c.fillStyle = "#18493e";
    c.fillRect(0, 0, 1024, 384);
    const meeting = purpose === "council";
    c.textAlign = "center";
    if (!meeting) {
      c.fillStyle = "#d4e4bf18";
      for (let y = 8; y < 384; y += 23) c.fillRect(0, y, 1024, 1);
      c.fillStyle = "#f1edd1";
      c.font = "italic 28px Georgia";
      c.fillText("Thứ hai, ngày 5 tháng 9", 512, 54);
    }
    const titleY = meeting ? 81 : 119;
    c.fillStyle = "#f1edd1";
    c.font = meeting ? "italic bold 48px Georgia" : "italic bold 41px Georgia";
    c.fillText(topic, 512, titleY);
    const width = c.measureText(topic).width;
    c.fillRect(512 - width / 2, titleY + 12, width, 2);
    if (purpose === "chemistry") c.fillText("2H₂ + O₂ → 2H₂O", 512, 239);
  });
  m.box("#c4bfb0", x - 0.062, 1.71, -1.32, 0.123, 1.53, 4.06);
  m.face(slate, x - 0.128, 1.71, -1.32, 3.93, 1.41, normal);
  m.box("#b6946a", x - 0.165, 0.97, -1.32, 0.23, 0.06, 4.13);
  m.box("#f1ebd3", x - 0.198, 1.022, -0.48, 0.035, 0.03, 0.15);
  m.box("#2a3d4c", x - 0.196, 1.043, -0.12, 0.1, 0.078, 0.21);
}

function award(m: CampusMesh, i: number) {
  return m.surface(i % 2 ? "award" : "merit", 440, 320, (c) => {
    c.fillStyle = "#faebbf";
    c.fillRect(0, 0, 440, 320);
    c.strokeStyle = "#bb812a";
    c.lineWidth = 9;
    c.strokeRect(11, 11, 418, 298);
    c.textAlign = "center";
    c.font = "bold 33px Georgia";
    c.fillStyle = wine;
    c.fillText("★", 220, 61);
    c.font = "bold 44px Georgia";
    c.fillText(i % 2 ? "GIẤY KHEN" : "BẰNG KHEN", 220, 124);
    c.fillStyle = "#786044";
    for (let j = 0; j < 4; j++) c.fillRect(85, 154 + j * 19, 270, 4);
    c.strokeStyle = wine;
    c.lineWidth = 4;
    c.beginPath();
    c.arc(315, 252, 26, 0, 2 * Math.PI);
    c.stroke();
  });
}

function officeAwards(m: CampusMesh, x: number) {
  for (const side of [-1, 1])
    for (let i = 0; i < 5; i++) {
      const z = -3.45 + i * 0.88;
      if (side === 1 && i < 2) continue;
      for (const y of [1.74, 2.41]) {
        m.box(oak, side * (x - 0.042), y, z, 0.074, 0.56, 0.764);
        m.face(award(m, i), side * (x - 0.084), y, z, 0.695, 0.5, (-side * Math.PI) / 2);
      }
    }
  for (const dx of [-1.35, -0.45, 0.45, 1.35]) {
    m.box(oak, dx, 2.1, -4.65, 0.8, 0.585, 0.065);
    m.face(award(m, 1), dx, 2.1, -4.61, 0.74, 0.54);
  }
}

function unionWall(m: CampusMesh, x: number) {
  const yaw = Math.PI / 2,
    z = -1.8;
  m.box(oak, x + 0.043, 1.71, z, 0.081, 1.53, 1.565);
  m.box("#c39244", x + 0.086, 1.71, z, 0.016, 1.463, 1.49);
  m.box("#fff5da", x + 0.097, 1.71, z, 0.014, 1.43, 1.46);
  m.face(m.picture(openingDay.src), x + 0.108, 1.71, z, (1.32 * openingDay.width) / openingDay.height, 1.32, yaw);
  m.sign("LIÊN ĐỘI THCS NGUYỄN THÁI BÌNH", x + 0.09, 2.79, z, 3.45, 0.36, wine, gold, yaw, true);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++)
      m.rod(
        i % 2 ? "#2e3769" : "#252a53",
        [-0.28 + s * (1.1 + i * 0.046), 0.61, -6.13],
        [-0.28 + s * (1.1 + i * 0.046), 2.8, -6.13],
        0.056,
      );
  }
  m.rod("#b9a36d", [-1.87, 2.8, -6.13], [1.31, 2.8, -6.13], 0.019);
}

export function teachingWall(m: CampusMesh, room: Room) {
  const x = room.width / 2 - 0.1;
  if (room.purpose === "office" || room.purpose === "administration" || room.purpose === "library") {
    if (room.purpose === "office") officeAwards(m, x);
    m.sign(room.name.toUpperCase(), 0, 3.04, -4.678, 2.55, 0.41, "#804225", gold);
    return;
  }
  if (room.purpose === "computing") return computerLab(m, room);
  if (room.purpose === "union") return unionWall(m, -x);
  if (room.purpose === "equipment" || room.purpose === "music") return;
  portrait(m, x);
  fiveLessons(m, x);
  const paper = "#f9f5df",
    ink = "#272839";
  m.sign("ĐỜI ĐỜI NHỚ ƠN CHỦ TỊCH HỒ CHÍ MINH VĨ ĐẠI !", x - 0.068, 2.794, -1.32, 3.59, 0.298, paper, ink, normal);
  m.sign("DẠY TỐT", x - 0.068, 3.174, -4.009, 0.85, 0.296, paper, ink, normal);
  m.sign("HỌC TỐT", x - 0.068, 3.174, 1.37, 0.85, 0.296, paper, ink, normal);
  if (room.purpose === "class") backOfClass(m, -x);
  if (room.purpose === "council") {
    // Face inward from the corridor wall, immediately left of the entrance.
    m.box("#2d3033", 0.988, 1.958, 2.039, 1.93, 1.137, 0.159);
    m.box("#101d28", 0.988, 1.958, 1.951, 1.847, 1.041, 0.022);
    m.box("#ef4a34", 1.782, 1.424, 1.935, 0.044, 0.013, 0.015);
    m.box("#3d3730", 1.778, 1.104, 2.108, 0.022, 0.72, 0.022);
    board(m, x, room.purpose);
    const { x: mx, y, z } = mirrorCenter;
    m.box("#916640", mx, y, z + 0.08, 0.99, 1.32, 0.108);
    m.box("#c7b691", mx, y, z + 0.02, 0.92, 1.248, 0.024);
  } else board(m, x, room.purpose);
}
