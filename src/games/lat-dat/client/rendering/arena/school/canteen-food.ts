import { lunch, shop, stockRack } from "../../../../logic/solo/maps/school/annexes";
import type { CampusMesh } from "./campus-mesh";

const packs = ["#d72728", "#f3a11e", "#248c55", "#2958b1"];
const sweets = ["#fdcc35", "#e74e71", "#8ec956", "#e68230", "#76c8ce"];

function wrapper(m: CampusMesh, index: number) {
  const tone = packs[index % packs.length];
  return m.surface("oishi" + tone, 256, 352, (c) => {
    const g = c.createLinearGradient(0, 0, 256, 0);
    g.addColorStop(0, "#822621");
    g.addColorStop(0.18, tone);
    g.addColorStop(0.48, tone);
    g.addColorStop(0.72, "#ffffff");
    g.addColorStop(1, tone);
    c.fillStyle = tone;
    c.fillRect(0, 0, 256, 352);
    c.globalAlpha = 0.21;
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 352);
    c.globalAlpha = 1;
    for (const y of [0, 326]) {
      c.fillStyle = "#ffdb66";
      c.fillRect(0, y, 256, 26);
      c.fillStyle = "#9b482484";
      for (let x = 0; x < 256; x += 5) c.fillRect(x, y, 2, 26);
    }
    c.translate(128, 172);
    c.rotate(-0.11);
    c.textAlign = "center";
    c.font = "italic 900 74px Arial";
    c.lineJoin = "round";
    c.lineWidth = 12;
    c.strokeStyle = "#a81a22";
    c.strokeText("Oishi", 0, 0);
    c.fillStyle = "#fffce8";
    c.fillText("Oishi", 0, 0);
    c.font = "bold 24px Arial";
    c.fillText(["Snack tôm", "Phô mai", "Bắp ngọt", "Mực cay"][index % 4], 0, 38);
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4,
        x = Math.cos(a) * i * 7 - 14,
        y = 88 + Math.sin(a) * i * 4.9;
      c.beginPath();
      c.ellipse(x, y, 43, 21, a, 0, Math.PI * 2);
      c.strokeStyle = "#b9611c";
      c.lineWidth = 4;
      c.stroke();
      c.fillStyle = i % 2 ? "#ffe485" : "#ffbd43";
      c.fill();
      c.fillStyle = "#fff0b7";
      c.fillRect(x - 9, y - 7, 16, 4);
    }
  });
}

function candy(m: CampusMesh, x: number, y: number, z: number, i: number) {
  const tone = sweets[i % sweets.length];
  m.ball(tone, x, y + 0.022, z, 0.038, 0.023, 0.022);
  m.rod("#fff0d0", [x - 0.009, y + 0.022, z], [x + 0.009, y + 0.022, z], 0.024);
  for (const s of [-1, 1]) m.box(tone, x + s * 0.046, y + 0.021, z, 0.027, 0.013, 0.04, 0.29, 0, 0.36 * s);
}

export function counterSnacks(m: CampusMesh) {
  for (const { x, z, w, d } of shop) {
    const long = w > d;
    const count = Math.floor((long ? w : d) / 0.32);
    const top = 1.08;
    for (let i = 0; i < count; i++) {
      const offset = (i - (count - 1) / 2) * 0.32;
      const cx = long ? x + offset : x,
        cz = long ? z : z + offset;
      const a = (long ? 0 : Math.PI / 2) + 0.21 * Math.cos(i * 2.41) + (i % 5 === 0 ? Math.PI : 0);
      const u = cx - (long ? 0 : 0.15),
        v = cz - (long ? 0.15 : 0);
      m.snackBag(wrapper(m, i), u, top, v, a, false);
      if (i % 3 === 1) m.snackBag(wrapper(m, i + 2), u + 0.022, top + 0.095, v + 0.021, a - 0.12, false);
      if (i % 4 < 2)
        m.snackBag(wrapper(m, i + 1), cx + (long ? 0 : 0.18), top, cz + (long ? 0.18 : 0), a - 0.04, false);
      else
        for (let k = 0; k < 8; k++)
          candy(
            m,
            cx + (long ? -0.08 : 0.104) + (k % 2) * 0.145,
            top,
            cz + (long ? 0.076 : -0.11) + Math.floor(k / 2) * 0.071 + 0.01 * Math.sin(k + i),
            i + k,
          );
    }
  }
}

function sting(m: CampusMesh, x: number, y: number, z: number) {
  const red = "#ce1421";
  m.rod("#9f1022", [x, y, z], [x, y + 0.026, z], 0.051);
  m.rod(red, [x, y + 0.023, z], [x, y + 0.19, z], 0.055);
  m.ball(red, x, y + 0.196, z, 0.055, 0.049, 0.055);
  m.rod(red, [x, y + 0.22, z], [x, y + 0.275, z], 0.027);
  m.rod("#efbd2c", [x, y + 0.265, z], [x, y + 0.292, z], 0.032);
  m.rod("#910f1b", [x, y + 0.078, z], [x, y + 0.159, z], 0.056);
  const label = m.surface("sting", 256, 136, (c) => {
    c.fillStyle = "#b30e17";
    c.fillRect(0, 0, 256, 136);
    c.fillStyle = "#ffe33f";
    c.translate(126, 98);
    c.rotate(-0.14);
    c.font = "italic 900 85px Arial";
    c.textAlign = "center";
    c.fillText("Sting", 0, 0, 250);
  });
  for (const s of [-1, 1]) m.face(label, x, y + 0.118, z + s * 0.057, 0.096, 0.059, s < 0 ? Math.PI : 0);
}

// The only shelves are inside the storeroom, facing the new opening.
export function stockPantry(m: CampusMesh) {
  const { x, z, w, d, h } = stockRack;
  for (const i of [-1, 1])
    for (const j of [-1, 1]) m.box("#415655", x + i * (w / 2 - 0.024), h / 2, z + j * (d / 2 - 0.024), 0.045, h, 0.045);
  for (let level = 0; level <= 4; level++) {
    const y = 0.185 + level * 0.46;
    m.box(m.weathered("timber"), x, y - 0.026, z, w, 0.052, d);
    for (let i = 0; i < 8; i++) {
      const u = x + (i - 3.5) * 0.271;
      if (level < 1) {
        m.box("#bf8548", u, y + 0.17, z, 0.257, 0.34, 0.5);
        m.box("#ffe2a8", u, y + 0.17, z - 0.252, 0.063, 0.335, 0.005);
      } else if (level === 2) {
        for (const j of [-1, 0, 1]) sting(m, u, y, z + j * 0.16);
      } else if (level === 4) {
        for (const j of [-1, 1])
          for (let k = 0; k < 3; k++) candy(m, u + j * 0.064, y, z + 0.094 * (k - 1), i + j + k + 2);
      } else {
        for (const j of [-1, 0, 1]) m.snackBag(wrapper(m, i + level), u, y, z + j * 0.143, Math.PI, true);
      }
    }
  }
}

function noodleBowl(m: CampusMesh, x: number, z: number, y: number, side: number) {
  const porcelain = "#f3f4dc";
  m.rod(porcelain, [x, y, z], [x, y + 0.034, z], 0.079);
  m.tapered(porcelain, x, y + 0.019, z, 0.135, 0.105);
  m.rod(porcelain, [x, y + 0.092, z], [x, y + 0.139, z], 0.135);
  m.ring("#307698", x, y + 0.126, z, 0.135, [0, 1, 0]);
  m.ring("#f7f8ee", x, y + 0.146, z, 0.131, [0, 1, 0]);
  m.rod("#de6b22", [x, y + 0.136, z], [x, y + 0.147, z], 0.126);
  for (let k = 0; k < 23; k++) {
    const a = k * 2.39,
      u = Math.cos(a) * 0.077,
      v = Math.sin(a) * 0.077;
    m.ring("#ffdb75", x + u * 0.93, y + 0.148 + (k % 4) * 0.003, z + v * 0.86, 0.031, [0, 1, 0.19 * Math.cos(a)]);
    if (k % 2 === 0) m.box(k % 4 === 0 ? "#6f9f34" : "#bd3425", x + u, y + 0.161, z + v, 0.016, 0.009, 0.012, 0, 0, a);
  }
  for (const t of [0, 0.027])
    m.rod("#bc8340", [x - 0.047 + t, y + 0.15, z], [x + 0.148 + t, y + 0.31, z + side * 0.1], 0.006);
}

export function serveNoodles(m: CampusMesh) {
  for (const [offset, side] of [
    [-1.46, 1],
    [-0.78, -1],
    [0.09, 1],
    [0.98, -1],
    [1.44, 1],
  ]) {
    const x = lunch.x + offset,
      z = lunch.z + side * 0.218;
    noodleBowl(m, x, z, lunch.height, side);
    sting(m, x + side * 0.264, lunch.height, z - side * 0.124);
  }
}
