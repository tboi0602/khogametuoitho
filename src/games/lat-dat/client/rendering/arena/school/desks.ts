import { workstation } from "./computer-lab";
import { cupboardBody } from "../../../../logic/solo/maps/school/openings";
import type { Fitting } from "../../../../logic/solo/maps/school/fittings";
import type { CampusMesh } from "./campus-mesh";
import { officeSupplies } from "./office-supplies";
const dark = "#61371f",
  walnut = "#80412e",
  steel = "#485757",
  plastic = "#dad2b7";

function table(
  m: CampusMesh,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  style: "wood" | "white" | "return" = "wood",
) {
  const white = style === "white";
  m.box(white ? "#fffef8" : m.weathered("timber"), x, h - 0.037, z, w, 0.074, d);
  m.box(white ? "#e9eae4" : walnut, x, h - 0.124, z, w - 0.044, 0.106, d - 0.048);
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      if (style === "return" && t === -1) continue;
      m.box(
        white ? "#e9eae4" : dark,
        x + s * (w / 2 - 0.065),
        h / 2 - 0.033,
        z + t * (d / 2 - 0.065),
        0.069,
        h - 0.066,
        0.068,
      );
    }
}
function chair(m: CampusMesh, x: number, z: number, angle = 0) {
  m.box(m.weathered("timber"), x, 0.45, z, 0.45, 0.055, 0.44);
  for (const s of [-1, 1]) {
    m.box(dark, x + s * 0.18, 0.212, z + 0.172 * angle, 0.056, 0.421, 0.056);
    m.box(walnut, x + s * 0.18, 0.466, z - 0.181 * angle, 0.058, 0.932, 0.058);
  }
  const timber = m.weathered("timber");
  for (const y of [0.75, 0.874])
    m.box(timber, x, y, z - (0.186 + (y - 0.75) * 0.13) * angle, 0.44, 0.1, 0.05, -0.1 * angle);
  for (const s of [-1, 1]) {
    m.rod(walnut, [x + s * 0.18, 0.186, z - 0.18], [x + s * 0.18, 0.186, z + 0.18], 0.017);
    for (const y of [0.75, 0.874]) m.ball("#c7984b", x + s * 0.18, y, z - 0.162 * angle, 0.011, 0.011, 0.011, true);
  }
}

// A two-place wooden desk and bench share their side runners. Leave both cubbies open.
function schoolDesk(m: CampusMesh, p: Fitting) {
  const { d, h } = p;
  const wood = m.weathered("mahogany");
  m.box(wood, 0.184, h - 0.026, 0, 0.487, 0.052, d);
  m.box(m.weathered("timber"), 0.18, h - 0.235, 0, 0.47, 0.04, d);
  m.box(dark, 0.392, h - 0.132, 0, 0.045, 0.183, d - 0.016);
  for (const z of [-d / 2 + 0.026, 0, d / 2 - 0.026]) m.box(walnut, 0.171, h - 0.127, z, 0.46, 0.21, 0.047);
  for (const s of [-1, 1]) {
    const z = s * (d / 2 - 0.088);
    m.box(m.weathered("timber"), 0, 0.055, z, 0.848, 0.104, 0.066);
    for (const x of [-0.3, 0.235]) m.rod("#b68b58", [x, 0.334, z - 0.044], [x, 0.334, z + 0.044], 0.018);
    m.box(dark, 0.235, 0.32, z, 0.083, 0.55, 0.074);
    m.box(walnut, -0.301, 0.388, z, 0.077, 0.769, 0.075, 0, 0.077);
    m.box(walnut, -0.031, 0.339, z, 0.627, 0.076, 0.071);
    m.box(wood, -0.231, 0.437, (s * d) / 4, 0.314, 0.061, d * 0.49);
    m.box(wood, -0.383, 0.694, (s * d) / 4, 0.058, 0.173, d * 0.49, 0, 0.064);
  }
  m.box(walnut, 0.237, 0.221, 0, 0.064, 0.087, d - 0.17);
  if (Math.abs(Math.floor(p.x * 11 + p.z * 7)) % 3 === 1) {
    m.box("#385873", 0.135, 0.583, 0.38, 0.227, 0.027, 0.301);
    m.box("#eee1bb", 0.108, 0.79, -0.297, 0.241, 0.015, 0.324, 0, 0, 0.115);
    m.box("#385873", 0.108, 0.801, -0.297, 0.241, 0.009, 0.012, 0, 0, 0.115);
  }
}

function monitor(m: CampusMesh, base: number) {
  // CRT with a deep case, curved bezel, separate tower, keyboard and mouse.
  m.box("#a8a395", 0.037, base + 0.046, 0, 0.31, 0.09, 0.299);
  m.box(plastic, 0.071, base + 0.252, 0, 0.35, 0.344, 0.385);
  m.box("#e6dfca", -0.114, base + 0.261, 0, 0.05, 0.367, 0.432);
  m.box("#838782", -0.141, base + 0.271, 0, 0.012, 0.29, 0.371);
  m.box("#273844", -0.149, base + 0.272, 0, 0.012, 0.261, 0.342);
  m.box("#8fd784", -0.147, base + 0.101, 0.144, 0.012, 0.009, 0.02);
  m.box(plastic, -0.252, base + 0.026, 0, 0.144, 0.036, 0.386);
  for (let i = 0; i < 4; i++) m.box("#9c998d", -0.297 + i * 0.03, base + 0.047, 0, 0.021, 0.012, 0.357);
  m.ball("#eee6d4", -0.232, base + 0.035, 0.312, 0.061, 0.033, 0.041);
  m.box("#c4bcaa", 0.053, base + 0.201, -0.356, 0.364, 0.403, 0.165);
  for (const h of [0.27, 0.332]) m.box("#5e6262", -0.135, base + h, -0.356, 0.018, 0.024, 0.133);
  m.box("#386565", -0.135, base + 0.151, -0.356, 0.013, 0.038, 0.035);
}

// The two pieces of the L meet along the computer's -z edge. Drop the
// fabric only on exposed edges so there is no skirt in the middle of the desk.
function blueCloth(m: CampusMesh, p: Fitting, top: number) {
  const { w, d, kind } = p;
  const short = kind === "computer";
  const join = kind === "printer" ? d : 0;
  const hem = "#a9cbe4";
  const overhang = 0.024;
  const depth = d + (short ? 0 : 2 * overhang);
  const z = short ? overhang : 0;
  m.box("#3975b1", 0, top + 0.012, z, w + 2 * overhang, 0.024, depth);
  for (const s of [-1, 1]) {
    const x = s * (w / 2 + 0.014);
    m.box("#3168a6", x, top - 0.088, z, 0.02, 0.21, depth);
    m.box(hem, x + s * 0.012, top - 0.161, z, 0.005, 0.015, depth);
    if (short && s === -1) continue;
    const gap = s === 1 ? join : 0;
    const end = s * (d / 2 + 0.014);
    m.box("#2c5d94", gap / 2, top - 0.088, end, w - gap, 0.21, 0.02);
    m.box(hem, gap / 2, top - 0.161, end + s * 0.012, w - gap, 0.015, 0.005);
  }
  return top + 0.024;
}

function keyboard(m: CampusMesh) {
  const casing = "#34393e",
    black = "#171d24";
  // The keybed faces the player on the board side. The audience sees the X stand.
  for (const s of [-1, 1]) {
    m.rod(black, [s * 0.5, 0.05, -0.24], [s * 0.5, 0.05, 0.24], 0.024);
    m.rod(black, [s * 0.49, 0.71, -0.22], [s * 0.49, 0.71, 0.22], 0.021);
    m.rod(casing, [s * 0.51, 0.05, 0.027 * s], [-s * 0.51, 0.71, 0.027 * s], 0.027);
    m.rod(black, [s * 0.37, 0.813, -0.122], [s * 0.37, 1.144, -0.232], 0.013);
  }
  m.rod(casing, [0, 0.375, -0.059], [0, 0.375, 0.059], 0.049);
  m.box(casing, 0, 0.771, 0, 1.54, 0.114, 0.512);
  m.box(black, 0, 0.823, -0.133, 1.49, 0.045, 0.211);
  m.box("#75acb0", 0, 0.849, -0.124, 0.198, 0.011, 0.078);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) m.box("#161a1c", side * 0.616, 0.85, -0.214 + i * 0.019, 0.198, 0.01, 0.009);
    for (let i = 0; i < 8; i++)
      m.box(i === 1 ? "#b34530" : "#a7aeaf", side * (0.156 + 0.041 * i), 0.853, -0.135, 0.025, 0.017, 0.052);
  }
  for (let i = 0; i < 52; i++) {
    const x = (i - 25.5) * 0.0269;
    m.box("#f6efd9", x, 0.838, 0.115, 0.025, 0.043, 0.239);
    if (i < 51 && i % 7 !== 1 && i % 7 !== 4) m.box("#181b20", x + 0.013, 0.871, 0.07, 0.016, 0.029, 0.153);
  }
  for (const i of [0, 1, 2])
    m.rod(black, [-0.37, 0.91 + i * 0.111, -0.154 - i * 0.037], [0.37, 0.91 + i * 0.111, -0.154 - i * 0.037], 0.011);
}
function cupboard(m: CampusMesh, p: Fitting) {
  const wood = m.weathered("timber");
  for (const { x, y, z, w, h, d } of cupboardBody(p)) m.box(wood, x, y, z, w, h, d);
  m.box("#694329", 0, p.h - 0.01, 0, p.w + 0.056, 0.06, p.d + 0.05);
  for (const side of [-1, 1]) {
    m.box("#654126", side * (p.w / 2 - 0.067), p.h / 2, -p.d / 2 + 0.066, 0.021, p.h - 0.15, 0.018);
    m.box("#7b482b", 0, p.h - 0.18 + side * 0.042, -p.d / 2 + 0.07, p.w - 0.12, 0.024, 0.027);
  }
}

export function desks(m: CampusMesh, p: Fitting) {
  const { kind, w, d } = p;
  m.at(p, p.y);
  switch (kind) {
    case "cupboard":
      cupboard(m, p);
      break;
    case "keyboard":
      keyboard(m);
      break;
    case "meetingTable":
      table(m, 0, 0, w, d, 0.795);
      blueCloth(m, p, 0.795);
      break;
    case "conference":
      table(m, 0, 0, w, d, 0.795);
      m.box("#32685a", 0, 0.806, 0, w - 0.18, 0.014, d - 0.18);
      for (const s of [-1, 1]) m.box("#e1c887", s * (w / 2 - 0.126), 0.815, 0, 0.008, 0.005, d - 0.27);
      break;
    case "chair":
      chair(m, 0, 0, 1);
      break;
    case "student":
      schoolDesk(m, p);
      break;
    case "printer":
    case "computer": {
      table(m, 0, 0, w, d, 0.76, kind === "computer" ? "return" : "wood");
      const top = blueCloth(m, p, 0.76);
      if (kind === "computer") {
        // Face the screen towards the open side of the L.
        m.at({ ...p, turn: ((p.turn + 2) % 4) as Fitting["turn"] }, p.y);
        monitor(m, top);
      } else officeSupplies(m, p, top);
      break;
    }
    case "station":
    case "master":
      workstation(m, p);
      break;
    case "lab":
      table(m, 0, -0.246, w, 0.634, 0.821);
      m.box("#5b7971", 0, 0.819, -0.246, w, 0.034, 0.648);
      for (const x of [-0.588, 0, 0.588]) {
        m.rod(walnut, [x, 0.423, 0.361], [x, 0.471, 0.361], 0.203);
        for (const s of [-1, 1]) m.box(steel, x + 0.121 * s, 0.214, 0.361, 0.067, 0.423, 0.103);
      }
      break;
    default:
      return;
  }
  m.at(p, p.y);
  m.contact(0, 0, 0, w * 1.61, d * 1.59);
}
