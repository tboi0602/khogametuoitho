import { windows, type Room } from "../../../../logic/solo/maps/school/plan";
import type { Fitting } from "../../../../logic/solo/maps/school/fittings";
import { seeded } from "../../../../logic/levels/seeded";
import type { CampusMesh } from "./campus-mesh";
import { bluePaint } from "./windows";

const plastic = "#1c222a",
  lead = "#403d39",
  normal = -Math.PI / 2;
function display(m: CampusMesh, index: number) {
  return m.surface(
    "LCD-" + index,
    512,
    288,
    (c) => {
      c.fillStyle = ["#10151b", "#118ecc", "#f9f9ff", "#24273c", "#fff2eb"][index];
      c.fillRect(0, 0, 512, 288);
      if (!index) return;
      if (index === 1) {
        c.fillStyle = "#61dfff";
        for (const x of [285, 340]) for (const y of [90, 145]) c.fillRect(x, y, 50, 50);
        for (let i = 0; i < 7; i++) c.fillRect(10, 11 + i * 33, 15, 16);
      } else {
        c.fillStyle = index === 3 ? "#161824" : "#dbddec";
        c.fillRect(0, 0, 512, 28);
        c.fillStyle = index === 3 ? "#faebd3" : "#253b5f";
        c.font = "bold 17px Arial";
        c.fillText("Hướng nghiệp", 51, 66);
        for (let i = 0; i < 6; i++) {
          c.fillStyle = index === 3 ? "#e7cc7c" : "#ffd565";
          c.fillRect(52 + 67 * i, 101, 58, 59 + (i % 2) * 12);
          c.fillStyle = "#664528";
          c.fillRect(56 + 67 * i, 110, 49, 3);
          c.fillStyle = "#8895a4";
          c.fillRect(52, 196 + i * 9, 275 + (i % 3) * 49, 3);
        }
      }
      c.fillStyle = "#282f38";
      c.fillRect(0, 276, 512, 12);
      for (let i = 0; i < 10; i++) {
        c.fillStyle = i % 2 ? "#ffdb80" : "#53bafa";
        c.fillRect(i * 16 + 6, 278, 8, 8);
      }
    },
    false,
  );
}
export function workstation(m: CampusMesh, p: Fitting) {
  const student = p.kind === "station";
  const turn = ((p.turn + (student ? 0 : 2)) % 4) as Fitting["turn"];
  m.at({ ...p, turn }, p.y);
  const desk = student ? 0.221 : 0,
    w = student ? 0.685 : p.w,
    d = p.d;
  const wood = m.weathered("timber");
  m.box(wood, desk, 0.731, 0, w, 0.055, d);
  m.box("#a46435", desk, 0.688, 0, w - 0.022, 0.034, d - 0.02);
  for (const side of [-1, 1]) {
    m.box(wood, desk, 0.348, side * (d / 2 - 0.044), w - 0.059, 0.696, 0.048);
    m.box("#61361f", desk, 0.028, side * (d / 2 - 0.044), w - 0.036, 0.056, 0.061);
  }
  m.box(wood, desk + w / 2 - 0.05, 0.524, 0, 0.04, 0.34, d - 0.113);
  m.box("#8e5936", desk, 0.625, -0.078, w - 0.065, 0.029, 0.538);
  const rack = d / 2 - 0.177;
  m.box(wood, desk, 0.089, rack, w - 0.052, 0.04, 0.244);
  m.box(plastic, desk, 0.318, rack, 0.452, 0.423, 0.183);
  for (let i = 0; i < 7; i++) m.box("#535254", desk - 0.229, 0.179 + i * 0.021, rack, 0.009, 0.006, 0.131);
  m.ball("#60bfff", desk - 0.232, 0.464, rack, 0.005, 0.009, 0.009);
  const x = desk + 0.105;
  m.box(plastic, x, 0.775, 0, 0.176, 0.029, 0.251);
  m.box("#393940", x + 0.019, 0.855, 0, 0.044, 0.182, 0.064);
  m.box(plastic, x, 1.027, 0, 0.046, 0.316, 0.533);
  const index = Math.abs(Math.round(p.x * 10 + 17 * p.z)) % 5;
  m.face(display(m, student ? index : 2), x - 0.024, 1.029, 0, 0.504, 0.284, normal);
  m.box("#8fce65", x - 0.025, 0.879, 0.227, 0.004, 0.003, 0.014);
  m.rod(lead, [x + 0.026, 0.984, 0], [desk + w / 2 - 0.011, 0.77, 0.19], 0.007);
  m.box("#171b20", desk - 0.144, 0.776, 0, 0.155, 0.025, 0.421);
  for (let j = -2; j <= 2; j++) m.box("#393b40", desk - 0.143 + j * 0.028, 0.791, 0, 0.021, 0.005, 0.405);
  m.ball("#29292b", desk - 0.144, 0.782, 0.305, 0.055, 0.026, 0.035);
  m.rod(lead, [desk - 0.13, 0.78, 0.307], [x, 0.772, 0.281], 0.004);
  if (student) {
    m.box("#d72a30", -0.343, 0.409, 0, 0.362, 0.063, 0.35);
    m.box("#9d1426", -0.343, 0.438, 0, 0.031, 0.011, 0.095);
    for (const s of [-1, 1]) {
      for (const t of [-1, 1])
        m.box("#b51d2d", -0.343 + s * 0.145, 0.194, t * 0.139, 0.047, 0.394, 0.049, -t * 0.099, s * 0.095);
      m.box("#cb2130", -0.343, 0.136, s * 0.15, 0.295, 0.036, 0.028);
    }
  }
}

function presentation(m: CampusMesh) {
  return m.surface(
    "school-presentation",
    1024,
    576,
    (c) => {
      c.fillStyle = "#dfedff";
      c.fillRect(0, 0, 1024, 576);
      c.strokeStyle = "#c5839d";
      c.lineWidth = 4;
      c.strokeRect(12, 12, 1000, 552);
      c.fillStyle = "#da2025";
      c.beginPath();
      c.arc(512, 84, 59, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#ffdb45";
      c.font = "bold 72px serif";
      c.textAlign = "center";
      c.fillText("★", 512, 108);
      c.fillStyle = "#24355b";
      c.font = "bold 23px serif";
      c.fillText("ĐỘI TNTP HỒ CHÍ MINH", 512, 179);
      c.fillText("LIÊN ĐỘI THCS NGUYỄN THÁI BÌNH", 512, 211);
      c.font = "bold 37px serif";
      ["TRIỂN KHAI ỨNG DỤNG HƯỚNG NGHIỆP", "CHO CÁC EM ĐỘI VIÊN THCS", "NĂM HỌC 2024 - 2025"].forEach((line, i) =>
        c.fillText(line, 512, 328 + i * 51),
      );
    },
    false,
  );
}

// In the rotated laboratory frame +x points to the board, +z to the teacher.
export function computerLab(m: CampusMesh, room: Room) {
  const x = room.width / 2 - 0.1;
  const center = -1.9;
  const board = m.surface("chalk-dust", 1024, 384, (c) => {
    const random = seeded(712);
    c.fillStyle = "#174941";
    c.fillRect(0, 0, 1024, 384);
    for (let i = 0; i < 1700; i++) {
      c.strokeStyle = i % 2 ? "#e3f4cf04" : "#06302a0b";
      c.lineWidth = 1 + random() * 8;
      c.beginPath();
      c.arc(random() * 1024, random() * 384, random() * 85, random() * 6, random() * 4);
      c.stroke();
    }
  });
  m.box("#c5cdcd", x - 0.049, 1.765, center, 0.082, 1.583, 4.83);
  m.face(board, x - 0.097, 1.765, center, 4.73, 1.487, normal);
  m.box("#939998", x - 0.13, 0.976, center, 0.175, 0.037, 4.79);
  m.box(plastic, x - 0.097, 3.023, center, 0.132, 0.95, 1.692);
  m.face(presentation(m), x - 0.166, 3.023, center, 1.61, 0.896, normal);
  m.box("#eff2fa", 0, 3.58, center, 2 * x - 0.03, 0.05, 8.075);
  for (const dx of [-8, -3, 2, 7]) m.box("#dce3ed", dx, 3.5, center, 0.22, 0.15, 8.08);
  for (const s of [-1, 1]) {
    const z = center + s * 4.02;
    for (let i = 0; i < 3; i++) m.box("#f1ebd4", 0, 2.95 + i * 0.183, z, 2 * x - 0.06, 0.09, 0.078);
    const fx = x - 2.26;
    m.rod(lead, [fx, 2.8, z], [fx, 2.73, z - s * 0.371], 0.056);
    for (const r of [0.15, 0.26, 0.318]) m.ring("#4b4642", fx, 2.73, z - s * 0.402, r, [0, 0, 1]);
    for (let i = 0; i < 15; i++) {
      const a = (i * Math.PI * 2) / 15;
      m.rod(
        lead,
        [fx, 2.73, z - s * 0.438],
        [fx + Math.cos(a) * 0.318, 2.73 + Math.sin(a) * 0.318, z - s * 0.401],
        0.006,
      );
    }
    m.fan(fx, 2.73, z - s * 0.368, "z", "#a58a65");
    m.rod("#534736", [fx, 2.73, z - s * 0.357], [fx, 2.73, z - s * 0.448], 0.062);
    m.rod(lead, [x - 0.14, 2.64, center + s * 0.55], [x - 0.14, 2.55, center + s * 2.89], 0.011);
    m.rod(lead, [x - 0.14, 2.55, center + s * 2.89], [x - 0.14, 2.73, z], 0.011);
    // Grilles sit inside the operable window frames.
    for (const offset of windows(room, s === -1)) {
      const u = -offset;
      for (let k = -2; k <= 2; k++) m.box(bluePaint, u + k * 0.315, 1.81, z, 0.019, 1.63, 0.023);
      for (let k = -1; k <= 1; k++) m.box(bluePaint, u, 1.8 + k * 0.37, z, 1.941, 0.019, 0.023);
    }
  }
  // Router, two antennas and a loop of cable beside the teacher's desk.
  m.box("#f2efe3", x - 0.32, 1.57, 1.79, 0.51, 0.043, 0.51);
  m.box("#f0efe0", x - 0.31, 1.63, 1.84, 0.271, 0.083, 0.21);
  for (const s of [-1, 1])
    m.rod("#e3dfd0", [x - 0.2 + s * 0.1, 1.67, 1.91], [x - 0.21 + s * 0.122, 1.966, 1.91], 0.009);
  m.rod(lead, [x - 0.22, 1.57, 1.9], [x - 0.165, 0.55, 2.071], 0.009);
  m.rod(lead, [x - 0.165, 0.55, 2.071], [x - 1.22, 0.34, 1.86], 0.009);
  m.ring(lead, x - 0.125, 3.1, -5.552, 0.128, [1, 0, 0]);
  m.box("#e7e1cf", x - 0.21, 2.94, -5.54, 0.32, 0.215, 0.34);
  m.rod(lead, [x - 0.29, 2.846, -5.52], [x - 0.53, 2.772, -5.48], 0.019);
  m.ball("#f4ecdf", x - 0.55, 2.746, -5.48, 0.096, 0.088, 0.095);
  m.ball("#24242c", x - 0.608, 2.702, -5.442, 0.049, 0.046, 0.046);
  const rules = m.surface("lab-rules", 384, 594, (c) => {
    c.fillStyle = "#fffde9";
    c.fillRect(0, 0, 384, 594);
    c.strokeStyle = "#273d53";
    c.lineWidth = 6;
    c.strokeRect(8, 8, 368, 578);
    c.fillStyle = "#28364b";
    c.textAlign = "center";
    c.font = "bold 26px Arial";
    c.fillText("NỘI QUY PHÒNG TIN HỌC", 192, 62, 351);
    c.font = "22px Arial";
    [
      "Giữ trật tự trong giờ học",
      "Ngồi đúng vị trí được phân công",
      "Bảo quản máy và thiết bị",
      "Giữ vệ sinh phòng máy",
      "Báo thầy cô khi có sự cố",
      "Tắt máy sau giờ thực hành",
    ].forEach((t, i) => c.fillText(i + 1 + ". " + t, 192, 136 + i * 72, 347));
  });
  m.face(rules, x - 5.34, 1.86, -5.916, 0.89, 1.41);
  const floor = m.surface("lab-tiles", 2048, 768, (c) => {
    for (let i = 0; i < 72; i++)
      for (let j = 0; j < 26; j++) {
        c.fillStyle = (i + j) % 2 ? "#ebd5ad" : "#dcb586";
        c.fillRect(i * 29, j * 30, 29, 30);
        c.fillStyle = "#fcf0d6";
        c.beginPath();
        c.arc(i * 29, j * 30, 6, 0, 7);
        c.fill();
      }
  });
  m.face(floor, 0, 0.005, center, 2 * x - 0.02, 8.04, 0, -Math.PI / 2);
}
