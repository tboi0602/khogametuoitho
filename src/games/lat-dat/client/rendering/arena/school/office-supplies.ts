import type { Fitting } from "../../../../logic/solo/maps/school/fittings";
import { point } from "../../../../logic/solo/maps/school/plan";
import type { CampusMesh } from "./campus-mesh";

function printer(m: CampusMesh) {
  const shell = "#e0dfd1",
    tray = "#343f47";
  m.box("#626970", 0, 0.039, 0, 0.484, 0.078, 0.372);
  m.box(shell, 0, 0.16, 0, 0.514, 0.204, 0.391);
  m.box(tray, 0, 0.164, 0.199, 0.387, 0.074, 0.022);
  m.box(tray, 0, 0.122, 0.254, 0.342, 0.018, 0.138);
  m.box("#fffcf2", -0.021, 0.135, 0.263, 0.218, 0.006, 0.162);
  m.box("#b7b8b2", 0, 0.279, -0.021, 0.478, 0.036, 0.351);
  m.box(shell, 0, 0.305, -0.018, 0.472, 0.02, 0.346);
  m.box(tray, 0.091, 0.271, 0.175, 0.212, 0.027, 0.059, 0.27);
  m.box("#7bbdb8", 0.064, 0.285, 0.173, 0.097, 0.008, 0.039, 0.27);
  m.ball("#91c876", 0.164, 0.286, 0.174, 0.013, 0.008, 0.013);
}

function folders(m: CampusMesh, x: number, z: number) {
  const covers = ["#9b4637", "#c99646", "#317771"];
  for (const [i, color] of covers.entries()) {
    const y = i * 0.048;
    const offset = x + (i === 1 ? -0.025 : i * 0.009);
    m.box(color, offset, y + 0.003, z, 0.31, 0.006, 0.395);
    m.box("#f5ecd3", offset, y + 0.024, z, 0.299, 0.036, 0.38);
    m.box(color, offset, y + 0.045, z, 0.31, 0.006, 0.395);
    m.box(color, offset, y + 0.024, z + 0.194, 0.31, 0.047, 0.009);
    m.box("#fff7e4", offset - 0.03, y + 0.024, z + 0.2, 0.144, 0.025, 0.004);
  }
  m.box("#f7f0cc", x + 0.018, 0.147, z - 0.092, 0.15, 0.006, 0.07);
}

function stationery(m: CampusMesh) {
  // An open ledger, loose pen and a cup of pencils.
  m.box("#774436", 0, 0.009, 0.122, 0.409, 0.018, 0.289);
  for (const s of [-1, 1]) {
    m.box("#f9f0dc", 0.098 * s, 0.025, 0.122, 0.188, 0.019, 0.272, 0, -s * 0.039);
    for (let i = 0; i < 6; i++)
      m.box("#a5b6bc", 0.098 * s, 0.036, 0.073 + 0.029 * i, 0.14, 0.002, 0.003, 0, -s * 0.039);
  }
  m.rod("#274364", [0.238, 0.01, 0.087], [0.283, 0.01, 0.241], 0.009);
  m.rod("#9e5642", [0.155, 0, -0.156], [0.155, 0.136, -0.156], 0.06);
  m.rod("#54362b", [0.155, 0.136, -0.156], [0.155, 0.139, -0.156], 0.051);
  for (const [i, color] of ["#e8af36", "#366185", "#c24a36", "#f6ce77"].entries()) {
    const dx = (i - 1.5) * 0.023;
    m.rod(
      color,
      [0.155 + dx, 0.137, -0.156],
      [0.155 + 2 * dx, 0.221 + (i % 3) * 0.025, -0.18 + (i % 2) * 0.052],
      0.009,
    );
  }
}

// Local +z is the accessible side of the long desk.
export function officeSupplies(m: CampusMesh, desk: Fitting, top: number) {
  m.at(desk, desk.y + top);
  folders(m, 0.54, -0.045);
  stationery(m);
  m.at({ ...point(desk, -desk.w / 2 + 0.47, -0.069), turn: desk.turn }, desk.y + top);
  printer(m);
}
