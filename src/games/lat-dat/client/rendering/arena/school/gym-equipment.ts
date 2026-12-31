import { CylinderGeometry, SphereGeometry } from "three";
import type { Fitting } from "../../../../logic/solo/maps/school/fittings";
import type { CampusMesh } from "./campus-mesh";

// One shared ball mesh per size; UV seams coincide at the back of the rack.
function sportsBall(m: CampusMesh, style: number) {
  return m.surface("match-ball-" + style, 512, 256, (c) => {
    c.fillStyle = style === 0 ? "#f3ecdd" : style === 1 ? "#da6324" : "#ffcf31";
    c.fillRect(0, 0, 512, 256);
    if (style === 0) {
      for (let j = 0; j <= 4; j++)
        for (let i = 0; i < 6; i++) {
          const x = 102.4 * (i + (j % 2) * 0.5),
            y = j * 64;
          c.fillStyle = "#243040";
          c.beginPath();
          for (let k = 0; k < 5; k++) {
            const a = k * Math.PI * 0.4;
            c.lineTo(x + 26 * Math.sin(a), y - 23 * Math.cos(a));
          }
          c.closePath();
          c.fill();
        }
    } else {
      for (let i = -2; i < 8; i++) {
        c.beginPath();
        for (let y = 0; y <= 256; y++)
          c.lineTo(i * (style === 1 ? 128 : 84) + Math.sin((y * Math.PI) / 256) * (i % 2 ? 30 : 57), y);
        c.strokeStyle = style === 1 ? "#342223" : i % 2 ? "#2057a1" : "#fffdf5";
        c.lineWidth = style === 1 ? 5 : 45;
        c.stroke();
      }
      if (style === 1) {
        c.fillStyle = "#342223";
        c.fillRect(0, 126, 512, 5);
        c.fillRect(255, 0, 5, 256);
      }
    }
  });
}

export function gymEquipment(m: CampusMesh, p: Fitting) {
  if (p.kind !== "sportsRack" && p.kind !== "gymKit") return;
  m.at(p, p.y);
  const edge = p.w / 2 - 0.043,
    metal = "#496464",
    wood = m.weathered("timber");
  for (const s of [-1, 1]) for (const t of [-1, 1]) m.box(metal, s * edge, p.h / 2, t * 0.281, 0.058, p.h, 0.055);
  if (p.kind === "sportsRack") {
    const levels = p.h > 1 ? 4 : 2;
    for (let j = 0; j < levels; j++) {
      const y = 0.13 + j * 0.43,
        style = j % 3,
        r = [0.113, 0.121, 0.108][style];
      const ball = new SphereGeometry(r, 20, 14);
      m.box(wood, 0, y, 0, p.w, 0.046, 0.59);
      m.rod(metal, [-edge, y + 0.108, 0.28], [edge, y + 0.108, 0.28], 0.015);
      for (let i = -Math.floor(edge / 0.31); i <= Math.floor(edge / 0.31); i++)
        m.geometry(ball, sportsBall(m, style), i * 0.298, y + 0.023 + r, 0.066, 0.7 * i);
    }
    if (p.h > 1) m.sign("BÓNG ĐÁ    •    BÓNG RỔ    •    BÓNG CHUYỀN", 0, p.h - 0.14, 0.318, p.w, 0.22);
  } else {
    for (const h of [0.1, 0.86, 1.95]) m.box(wood, 0, h, 0, p.w, 0.055, 0.67);
    const cone = new CylinderGeometry(0.022, 0.108, 0.246, 18);
    for (let i = -3; i <= 3; i++) {
      const x = 0.615 * i;
      m.ring(i % 2 ? "#42adb6" : "#e5822c", x, 1.49, 0.075, 0.395, [0, 0, 1]);
      m.box("#ceab68", x, 1.887, 0.038, 0.038, 0.045, 0.18);
      for (let j = 0; j < 4; j++) {
        const a = 0.16 + j * 0.075;
        m.box("#f77424", x, a, 0, 0.274, 0.032, 0.274);
        m.geometry(cone, "#ff742b", x, a + 0.13, 0);
      }
      m.rod("#c8985e", [x, 0.89, 0.177], [x, 1.329, 0.177], 0.017);
      m.ring("#cf303f", x, 1.448, 0.177, 0.121, [0, 0, 1]);
      for (let j = -4; j <= 4; j++) {
        const d = j * 0.022,
          h = Math.sqrt(0.0146 - d * d);
        m.rod("#f4eddb", [x + d, 1.448 - h, 0.177], [x + d, 1.448 + h, 0.177], 0.002);
        m.rod("#f4eddb", [x - h, 1.448 + d, 0.177], [x + h, 1.448 + d, 0.177], 0.002);
      }
    }
  }
  m.contact(0, 0, 0, p.w * 1.16, p.d * 1.55);
}
