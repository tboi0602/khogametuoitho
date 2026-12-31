import type { Fitting } from "../../../../logic/solo/maps/school/fittings";
import type { CampusMesh } from "./campus-mesh";

function teaSet(m: CampusMesh, y: number) {
  const ceramic = "#f9f7de",
    blue = "#386089";
  m.box(m.weathered("mahogany"), 0, y + 0.017, 0, 0.92, 0.034, 0.55);
  for (const s of [-1, 1]) {
    m.box("#b98b48", 0, y + 0.037, s * 0.263, 0.92, 0.03, 0.02);
    for (const i of [-1, 0, 1]) {
      const x = i * 0.238,
        z = s * 0.166;
      m.rod(ceramic, [x, y + 0.034, z], [x, y + 0.049, z], 0.081);
      m.rod(ceramic, [x, y + 0.049, z], [x, y + 0.126, z], 0.049);
      m.rod("#975325", [x, y + 0.126, z], [x, y + 0.128, z], 0.042);
      m.ring(blue, x, y + 0.108, z, 0.05, [0, 1, 0]);
      m.ring(ceramic, x + 0.052, y + 0.087, z, 0.025, [0, 0, 1]);
    }
  }
  m.ball(ceramic, 0, y + 0.141, 0, 0.128, 0.116, 0.111);
  m.ring(blue, 0, y + 0.14, 0, 0.117, [0, 1, 0]);
  m.ring(ceramic, -0.13, y + 0.164, 0, 0.072, [0, 0, 1]);
  m.rod(ceramic, [0.073, y + 0.113, 0], [0.199, y + 0.241, 0], 0.025);
  m.rod(blue, [0, y + 0.235, 0], [0, y + 0.251, 0], 0.081);
  m.ball(ceramic, 0, y + 0.269, 0, 0.023, 0.026, 0.023);
}

export function administrativeFurniture(m: CampusMesh, p: Fitting) {
  if (p.kind !== "tea") return;
  m.at(p, p.y);
  const { w, d, h } = p;
  m.contact(0, 0, 0, w * 1.5, d * 1.8);
  const wood = m.weathered("mahogany");
  for (const s of [-1, 1]) {
    m.box(wood, 0, h - 0.098, s * 0.434, w - 0.27, 0.112, 0.066);
    m.box(wood, s * 1.076, h - 0.098, 0, 0.067, 0.112, d - 0.28);
    m.box("#74a8a1", 0, h - 0.016, s * (d / 2 - 0.008), w, 0.027, 0.014);
    for (const t of [-1, 1]) {
      m.rod(wood, [s * 1.076, 0, t * 0.434], [s * 1.076, h - 0.03, t * 0.434], 0.057);
      m.ring("#c09448", s * 1.076, 0.101, t * 0.434, 0.057, [0, 1, 0]);
    }
  }
  m.box(wood, 0, 0.29, 0, w - 0.33, 0.042, d - 0.26);
  const pane = m.surface(
    "blue-tinted-glass",
    256,
    128,
    (c) => {
      const sheen = c.createLinearGradient(0, 0, 256, 128);
      sheen.addColorStop(0, "#a7d2d0");
      sheen.addColorStop(0.34, "#c6e8df");
      sheen.addColorStop(0.38, "#effff6");
      sheen.addColorStop(0.61, "#91c7c9");
      sheen.addColorStop(1, "#c3d9dc");
      c.fillStyle = sheen;
      c.fillRect(0, 0, 256, 128);
    },
    false,
  );
  pane.transparent = true;
  pane.opacity = 0.32;
  pane.depthWrite = false;
  m.box(pane, 0, h - 0.015, 0, w, 0.03, d);
  teaSet(m, h);
}
