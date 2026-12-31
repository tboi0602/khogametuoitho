import { stairMural } from "./stair-mural";
import { flagGardens } from "./flag-gardens";
import scarf from "./khan-quang.png";
import {
  depth,
  wingBack,
  entrance,
  flagBase,
  flagDeckTop,
  flights,
  handrailHeight,
  stairRails,
  stairs,
  main,
} from "../../../../logic/solo/maps/school/plan";
import { stairPaint } from "./patina";
import type { CampusMesh } from "./campus-mesh";

export function assembly(m: CampusMesh) {
  m.at(main, main.base);
  stairMural(m);
  const edge = depth / 2 + entrance.projection;
  const rear = wingBack(main.id);
  const canopyDepth = entrance.projection + 0.4;
  const blue = "#133c80",
    ivory = "#fff8dc",
    honey = "#f0b844";
  m.box(ivory, 0, 3.48, edge - canopyDepth / 2 + 0.1, entrance.width, 0.23, canopyDepth);
  m.box(blue, 0, 3.88, edge + 0.04, entrance.width + 0.03, 0.88, 0.26);
  m.sign("TIÊN HỌC LỄ - HẬU HỌC VĂN", 0, 3.88, edge + 0.177, 11.52, 0.84, blue, "#fffef6", 0, true);
  m.box(honey, 0, 4.37, edge, entrance.width + 0.15, 0.12, 0.39);
  m.box(ivory, 0, 3.4, edge, entrance.width + 0.11, 0.06, 0.33);
  m.box("#af251e", 0, 3.1, 4.61, 8, 0.5, 0.17);
  m.sign("NƯỚC CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM MUÔN NĂM!", 0, 3.1, 4.7, 7.96, 0.45, "#b72c24", "#ffdf70", 0, true);
  for (const s of [-1, 1]) {
    m.box(honey, s * (entrance.width / 2 - 0.1), 4.59, edge - canopyDepth / 2 + 0.1, 0.26, 0.08, canopyDepth - 0.11);
    const x = (entrance.width / 2 - 1.34) * s;
    m.contact(x, 0, edge - 0.78, 1.74, 1.78);
    m.box(honey, x, 0.74, edge - 0.78, 0.82, 0.1, 0.82);
    m.box(honey, x, 3.26, edge - 0.78, 0.66, 0.22, 0.66);
    m.box("#ffe28a", x, 3.34, edge - 0.78, 0.75, 0.08, 0.75);
    for (let i = 0; i < 22; i++) {
      const y = 0.85 + i * 0.106;
      m.box("#d58d69", x, y, edge - 0.78, 0.516, 0.008, 0.516);
      m.box("#d58d69", x + (i % 2 ? 0.13 : -0.08), y + 0.054, edge - 0.522, 0.008, 0.106, 0.009);
    }
    for (let i = 0; i < 4; i++) {
      const px = s * (1.34 + i * 1.29);
      const col = ["#fa5678", "#ff9c34", "#a657ca", "#16b8d4"][(i + (s > 0 ? 1 : 0)) % 4];
      m.rod(ivory, [px, 4.4, edge], [px, 5.95, edge], 0.018);
      const cloth = m.surface(col, 8, 8, (c) => {
        c.fillStyle = col;
        c.fillRect(0, 0, 8, 8);
      });
      m.flag(cloth, px, 5.44, edge, 0.44, 0.94);
    }
  }
  for (const flight of flights) {
    for (const { z, top } of flight.treads)
      m.box(
        "#ffe19b",
        flight.x,
        top + 0.005,
        z + Math.sign(flight.from - flight.to) * (flight.depth / 2 - 0.023),
        2 * stairs.lane - 0.05,
        0.012,
        0.044,
      );
  }
  for (const { start, end } of stairRails) {
    const dx = end.x - start.x,
      dy = end.y - start.y,
      dz = end.z - start.z;
    const pitch = -Math.atan2(dy, Math.hypot(dx, dz));
    const yaw = Math.atan2(dx, dz);
    const run = Math.hypot(dx, dy, dz);
    const x = (start.x + end.x) / 2,
      y = (start.y + end.y) / 2,
      z = (start.z + end.z) / 2;
    m.box(stairPaint, x, y + handrailHeight, z, 0.15, 0.105, run, pitch, 0, yaw);
    m.box(stairPaint, x, y + 0.19, z, 0.11, 0.084, run, pitch, 0, yaw);
  }
  const clear = stairs.landing - stairs.slab;
  // A continuous plaster soffit follows the upper run into the flat landing.
  const upper = flights[1];
  const run = upper.to - upper.from,
    rise = upper.end - upper.start;
  const tilt = -Math.atan2(rise, run);
  m.box(
    "#f6d07a",
    upper.x,
    (upper.start + upper.end - stairs.slab) / 2 - 0.006,
    (upper.from + upper.to) / 2,
    2 * stairs.lane,
    stairs.slab * Math.cos(tilt),
    Math.hypot(run, rise),
    tilt,
  );
  for (const side of [-1, 1]) {
    const x = stairs.exit + side * 0.825;
    m.box("#163d65", x, clear / 2, rear, 0.085, clear, 0.25);
  }
  m.box("#163d65", stairs.exit, clear - 0.03, rear, 1.72, 0.06, 0.25);
  m.rod("#ebe4d2", [0, 4.39, edge], [0, 10.6, edge], 0.04);
  m.ball(honey, 0, 10.62, edge, 0.083, 0.083, 0.083);
  const flag = m.surface(
    "red-star",
    384,
    256,
    (c) => {
      c.fillStyle = "#ed1c23";
      c.fillRect(0, 0, 384, 256);
      c.fillStyle = "#ffea30";
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (Math.PI * i) / 5,
          r = i % 2 ? 29 : 77;
        c.lineTo(192 + Math.sin(a) * r, 128 - Math.cos(a) * r);
      }
      c.fill();
    },
    false,
  );
  m.flag(flag, 0, 9.94, edge, 1.87, 1.24);
  m.at();
  const { x, z } = flagBase;
  const cap = flagDeckTop + flagBase.plinth;
  flagGardens(m);
  m.at();
  m.box("#d3c8b4", x, cap + 0.007, z, 0.555, 0.027, 0.555);
  m.ball(honey, x, 10.21, z, 0.14, 0.14, 0.14);
  m.flag(flag, x, 9.27, z, 2.55, 1.7);
  m.rod("#d8bf87", [x + 0.19, cap + 0.21, z], [x + 0.14, 10, z], 0.014);
  m.at(main, main.base);

  // The pole passes behind the print.
  m.box(ivory, 0, 5.57, edge + 0.07, 1.828, 2.27, 0.097);
  m.face(m.picture(scarf.src), 0, 5.57, edge + 0.13, 1.776, 2.22);
}
