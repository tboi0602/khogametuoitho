import { canteen } from "../../../../logic/solo/maps/school/plan";
import { pantry, roofPosts } from "../../../../logic/solo/maps/school/annexes";
import { seeded } from "../../../../logic/levels/seeded";
import type { CampusMesh } from "./campus-mesh";

// Overlapping bundles of dried palm. Each blade shares a spine and has two differently lit faces.
export function palmMat(m: CampusMesh, roof: boolean) {
  return m.surface(roof ? "palm-roof" : "palm-wall", 1024, 512, (c) => {
    const r = seeded(2807);
    c.fillStyle = roof ? "#765231" : "#855f37";
    c.fillRect(0, 0, 1024, 512);
    for (let row = 0; row < (roof ? 1 : 4); row++) {
      const y = row * 128;
      for (let i = -6; i < 154; i++) {
        const x = i * 7,
          dx = (r() - 0.5) * (roof ? 39 : 27),
          h = roof ? 520 : 143 + r() * 47;
        const l = 32 + r() * 17 + (roof ? 0 : 9);
        for (const side of [-1, 1]) {
          c.fillStyle = "hsl(" + (34 + r() * 8) + " 44% " + (l + side * 5) + "%)";
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x + side * 5, y);
          c.lineTo(x + dx + side * 3.5, y + h * 0.87);
          c.lineTo(x + dx, y + h);
          c.closePath();
          c.fill();
        }
      }
      if (!roof) {
        c.fillStyle = "#70482588";
        c.fillRect(0, y, 1024, 8);
        c.fillStyle = "#c19b62";
        c.fillRect(0, y, 1024, 3);
      }
    }
  });
}

export function palmRoof(m: CampusMesh) {
  const pitch = 0.325,
    slope = Math.tan(pitch),
    half = canteen.width / 2,
    run = canteen.depth / 2,
    eave = run + 0.72,
    ridge = 3.29 + run * slope,
    steel = "#819897",
    timber = m.weathered("timber"),
    straw = palmMat(m, true);
  const r = seeded(178);
  for (const s of [-1, 1]) {
    for (const z of roofPosts) m.rod(timber, [s * (half - 0.04), 0, z], [s * (half - 0.04), 3.26, z], 0.098);
    // Leave the pitch-facing gable open, including the horizontal wall battens.
    if (s < 0) {
      for (const y of [0.28, 1.36, 2.55, 3.14]) m.rod(timber, [-half + 0.117, y, -run], [-half + 0.117, y, run], 0.041);
      for (let i = 0; i < 16; i++) {
        const y = 3.2 + ((ridge - 3.2) * i) / 16;
        m.box(straw, -half + 0.03, y, 0, 0.091, 0.108, 2 * run * (1 - i / 16));
      }
    }
    const mid = eave / 2,
      length = eave / Math.cos(pitch);
    m.box(steel, 0, ridge - mid * slope, s * mid, canteen.width + 1.32, 0.072, length, s * pitch);
    for (let i = -half - 0.56; i <= half + 0.58; i += 0.205)
      m.box("#69837f", i, ridge - 0.048 - mid * slope, s * mid, 0.038, 0.057, length, s * pitch);
    const step = eave / 7;
    for (let row = 0; row < 7; row++) {
      const z = (row + 0.5) * step;
      m.box(straw, 0, ridge + 0.101 - z * slope, s * z, canteen.width + 1.53, 0.108, step + 0.15, s * (pitch + 0.075));
      const y = ridge - 0.123 - z * slope;
      m.rod(timber, [-half - 0.55, y, s * z], [half + 0.55, y, s * z], 0.047);
    }
    for (let x = -half - 0.73; x < half + 0.74; x += 0.0515) {
      m.box(
        r() > 0.34 ? "#b89454" : "#d1ad6b",
        x,
        ridge - eave * slope + 0.05 - r() * 0.073,
        s * (eave + 0.075 + r() * 0.055),
        0.054,
        0.038,
        0.29 + r() * 0.34,
        s * (0.61 + r() * 0.49),
        0,
        r() * 0.16,
      );
    }
    m.rod(timber, [-half - 0.13, 3.17, s * (run - 0.1)], [half + 0.13, 3.17, s * (run - 0.1)], 0.101);
  }
  for (const x of [-half + 0.09, pantry.x, 1.68, half - 0.09]) {
    m.rod(timber, [x, 3.18, 0], [x, ridge, 0], 0.062);
    m.rod(timber, [x, 3.18, -run + 0.1], [x, 3.18, run - 0.1], 0.075);
    for (const s of [-1, 1]) m.rod(timber, [x, ridge - 0.135, 0], [x, 3.16, s * run], 0.079);
  }
  m.rod(timber, [-half - 0.85, ridge + 0.16, 0], [half + 0.85, ridge + 0.16, 0], 0.125);
}
